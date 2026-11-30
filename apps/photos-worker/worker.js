// Citea Motors photo storage on Cloudflare R2.
// Team members (any valid portal login) can upload, sign and delete; anyone holding a signed link can view
// that one photo until the link expires. No passwords or API keys live here: logins are checked against
// Supabase's public signing keys, and the link-signing key is generated once and kept inside the bucket.
const SUPABASE = "https://asobgojrhatjpazgwnjp.supabase.co";
const ISSUER = SUPABASE + "/auth/v1";
const KEY_OBJ = "_sys/sign-key";
const MAX_TTL = 60 * 24 * 3600; // 60 days

const cors = (h = {}) => ({ "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,HEAD,PUT,POST,DELETE,OPTIONS", "Access-Control-Allow-Headers": "Authorization,Content-Type", "Access-Control-Max-Age": "86400", ...h });
const json = (b, s = 200) => new Response(JSON.stringify(b), { status: s, headers: cors({ "Content-Type": "application/json" }) });
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const okPath = (p) => typeof p === "string" && p.length > 0 && p.length < 400 && !p.startsWith("_sys/") && !p.includes("..") && /^[\w\-./]+$/.test(p);

let jwks = null, jwksAt = 0, signKey = null;
async function verifyJwt(req) {
  const m = (req.headers.get("Authorization") || "").match(/^Bearer (.+)$/); if (!m) return null;
  const [h, p, s] = m[1].split("."); if (!s) return null;
  let head, body; try { head = JSON.parse(new TextDecoder().decode(unb64u(h))); body = JSON.parse(new TextDecoder().decode(unb64u(p))); } catch { return null; }
  if (body.exp * 1000 < Date.now() || body.iss !== ISSUER || body.role !== "authenticated") return null;
  if (!jwks || Date.now() - jwksAt > 3600e3) { jwks = (await (await fetch(ISSUER + "/.well-known/jwks.json")).json()).keys || []; jwksAt = Date.now(); }
  const k = jwks.find((x) => x.kid === head.kid) || jwks[0]; if (!k || head.alg !== "ES256") return null;
  const key = await crypto.subtle.importKey("jwk", k, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, unb64u(s), new TextEncoder().encode(h + "." + p));
  return ok ? body : null;
}
async function hmacKey(env) {
  if (signKey) return signKey;
  let o = await env.PHOTOS.get(KEY_OBJ), raw;
  if (o) raw = new Uint8Array(await o.arrayBuffer());
  else { raw = crypto.getRandomValues(new Uint8Array(32)); await env.PHOTOS.put(KEY_OBJ, raw); }
  signKey = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
  return signKey;
}
async function sig(env, path, exp) { return b64u(await crypto.subtle.sign("HMAC", await hmacKey(env), new TextEncoder().encode(path + "|" + exp))); }

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors() });

    // view a photo with a signed link: /o/<path>?e=<expiry>&s=<signature>
    if ((req.method === "GET" || req.method === "HEAD") && url.pathname.startsWith("/o/")) {
      const path = decodeURIComponent(url.pathname.slice(3)), e = +url.searchParams.get("e"), s = url.searchParams.get("s") || "";
      if (!okPath(path) || !e || e * 1000 < Date.now() || s !== (await sig(env, path, e))) return new Response("Link expired or invalid", { status: 403, headers: cors() });
      const cache = caches.default, ck = new Request(url.origin + "/c/" + encodeURIComponent(path));
      let res = await cache.match(ck);
      if (!res) {
        const o = await env.PHOTOS.get(path); if (!o) return new Response("Not found", { status: 404, headers: cors() });
        res = new Response(o.body, { headers: { "Content-Type": o.httpMetadata?.contentType || "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", ETag: o.httpEtag } });
        ctx.waitUntil(cache.put(ck, res.clone()));
      }
      const out = new Response(res.body, res); Object.entries(cors({ "Cache-Control": "private, max-age=86400" })).forEach(([k, v]) => out.headers.set(k, v)); return out;
    }

    if (url.pathname === "/" ) return json({ ok: true, service: "citea-photos" });

    // copy photos straight from Supabase: POST /pull {urls:[Supabase signed links]}.
    // No login needed: a Supabase signed link already proves Supabase allowed reading that one photo,
    // and it can only be stored under its own bucket/path.
    if (req.method === "POST" && url.pathname === "/pull") {
      const b = await req.json().catch(() => ({})); const urls = (b.urls || []).slice(0, 50);
      const re = /^https:\/\/asobgojrhatjpazgwnjp\.supabase\.co\/storage\/v1\/object\/sign\/(ws-photos|body-photos)\/([^?]+)\?token=/;
      const out = await Promise.all(urls.map(async (u) => {
        const m = typeof u === "string" && u.match(re); if (!m) return { url: u, error: "Not a Supabase photo link" };
        const path = m[1] + "/" + decodeURIComponent(m[2]); if (!okPath(path)) return { path, error: "Bad path" };
        const h = await env.PHOTOS.head(path); if (h) return { path, size: h.size, already: true };
        const r = await fetch(u); if (!r.ok) return { path, error: "Supabase " + r.status };
        const buf = await r.arrayBuffer();
        await env.PHOTOS.put(path, buf, { httpMetadata: { contentType: r.headers.get("Content-Type") || "image/jpeg" }, customMetadata: { from: "supabase" } });
        return { path, size: buf.byteLength };
      }));
      return json(out);
    }
    const user = await verifyJwt(req); if (!user) return json({ error: "Sign in to the team portal" }, 401);

    // upload: PUT /u/<path>  (body = the image)
    if (req.method === "PUT" && url.pathname.startsWith("/u/")) {
      const path = decodeURIComponent(url.pathname.slice(3)); if (!okPath(path)) return json({ error: "Bad path" }, 400);
      const len = +req.headers.get("Content-Length") || 0; if (len > 25e6) return json({ error: "Too big" }, 413);
      await env.PHOTOS.put(path, req.body, { httpMetadata: { contentType: req.headers.get("Content-Type") || "image/jpeg" }, customMetadata: { by: user.sub } });
      return json({ path });
    }
    // signed links: POST /sign {paths:[...], ttl}
    if (req.method === "POST" && url.pathname === "/sign") {
      const b = await req.json().catch(() => ({})), ttl = Math.min(Math.max(+b.ttl || 3600, 60), MAX_TTL), exp = Math.floor(Date.now() / 1000) + ttl;
      const paths = (b.paths || []).slice(0, 500);
      const out = await Promise.all(paths.map(async (p) => {
        if (!okPath(p)) return { path: p, error: "Bad path", signedUrl: null };
        if (b.check !== false) { const h = await env.PHOTOS.head(p); if (!h) return { path: p, error: "Object not found", signedUrl: null }; }
        return { path: p, signedUrl: `${url.origin}/o/${encodeURIComponent(p).replace(/%2F/g, "/")}?e=${exp}&s=${await sig(env, p, exp)}`, error: null };
      }));
      return json(out);
    }
    // which of these exist: POST /exists {paths}
    if (req.method === "POST" && url.pathname === "/exists") {
      const b = await req.json().catch(() => ({})); const paths = (b.paths || []).filter(okPath).slice(0, 1000);
      const have = (await Promise.all(paths.map(async (p) => ((await env.PHOTOS.head(p)) ? p : null)))).filter(Boolean);
      return json({ have });
    }
    // delete: POST /delete {paths}
    if (req.method === "POST" && url.pathname === "/delete") {
      const b = await req.json().catch(() => ({})); const paths = (b.paths || []).filter(okPath).slice(0, 1000);
      if (paths.length) await env.PHOTOS.delete(paths); return json({ deleted: paths.length });
    }
    return json({ error: "Not found" }, 404);
  },
};
