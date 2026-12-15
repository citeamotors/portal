// Phone notifications (web push) for the Citea Motors team portal.
// Woken by the database (x-push-token) after a website lead or a team message is saved,
// and by a signed-in team member who taps "Send a test" in Settings.
// The signing keys are made here the first time and kept in the database vault.
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const LEAD_KIND: Record<string, string> = { contact: "Message", availability: "Car question", trade: "Sell / trade", service: "Service request", test_drive: "Test drive", job_application: "Job application" };
const cut = (s: unknown, n: number) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const b64u = (a: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(a))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function makeKeys() {
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = b64u(await crypto.subtle.exportKey("raw", k.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", k.privateKey);
  return { pub, priv: String(jwk.d) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const URL_ = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(URL_, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let body: any = {};
  try { body = await req.json(); } catch { /* empty */ }

  // The database wakes this with its token; a signed-in team member may only send a test to themselves.
  let testUser: string | null = null;
  const tok = req.headers.get("x-push-token");
  if (tok) {
    const { data: ok } = await admin.rpc("push_token_ok", { p_token: tok });
    if (ok !== true) return out({ error: "not allowed" }, 403);
  } else {
    const sb = createClient(URL_, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: u } = await sb.auth.getUser();
    if (!u?.user || body.type !== "test") return out({ error: "not allowed" }, 403);
    testUser = u.user.id;
  }
  let { data: cfg } = await admin.rpc("push_keys");
  if (!cfg?.private) {
    const k = await makeKeys();
    await admin.rpc("push_save_keys", { p_public: k.pub, p_private: k.priv });
    ({ data: cfg } = await admin.rpc("push_keys"));
  }
  if (body.type === "setup") return out({ ok: true, ready: !!cfg?.private });
  if (!cfg?.private) return out({ error: "keys not ready" }, 500);
  webpush.setVapidDetails("mailto:service@citeamotors.com", cfg.public, cfg.private);

  // what to say and who hears it
  let users: string[] = [], pref = "", note: any = null;
  if (testUser) {
    users = [testUser]; pref = "";
    note = { title: "Citea Motors", body: "Notifications are on for this phone.", url: "./#inbox", tag: "test" };
  } else if (body.type === "lead") {
    const { data: l } = await admin.from("leads").select("id,kind,name,message,data,status").eq("id", body.id).single();
    if (!l) return out({ error: "no lead" }, 404);
    const { data: team } = await admin.from("profiles").select("id,role,role_id,active").eq("active", true).in("role", ["owner", "gm"]);
    const { data: roles } = await admin.from("team_roles").select("id,perms");
    const off = new Set((roles || []).filter((r: any) => r?.perms?.pages?.leads === false).map((r: any) => r.id));
    users = (team || []).filter((p: any) => p.role === "owner" || !off.has(p.role_id)).map((p: any) => p.id);
    pref = "leads";
    const what = LEAD_KIND[l.kind] || "Website lead";
    const about = l.data?.vehicle ? " · " + cut(l.data.vehicle, 40) : "";
    note = { title: `New ${what.toLowerCase()} from the website`, body: cut((l.name || "Someone") + about + (l.message ? ": " + l.message : ""), 160), url: "./#leads", tag: "lead-" + l.id };
  } else if (body.type === "message") {
    const { data: m } = await admin.from("team_messages").select("id,sender,recipients,body,is_task,due").eq("id", body.id).single();
    if (!m) return out({ error: "no message" }, 404);
    const { data: s } = await admin.from("profiles").select("name").eq("id", m.sender).maybeSingle();
    users = (m.recipients || []).filter((u: string) => u && u !== m.sender);
    pref = "messages";
    note = { title: `${m.is_task ? "New task" : "Message"} from ${s?.name || "the team"}`, body: cut(m.body, 160), url: "./#inbox", tag: "msg-" + m.id };
  } else return out({ error: "unknown type" }, 400);
  if (!users.length) return out({ ok: true, sent: 0 });

  const { data: subs } = await admin.from("push_subscriptions").select("id,user_id,endpoint,p256dh,auth,prefs").in("user_id", users);
  let sent = 0, gone = 0;
  await Promise.all((subs || []).filter((x: any) => !pref || x.prefs?.[pref] !== false).map(async (x: any) => {
    try {
      await webpush.sendNotification({ endpoint: x.endpoint, keys: { p256dh: x.p256dh, auth: x.auth } }, JSON.stringify(note), { TTL: 86400, urgency: "high", topic: String(note.tag).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) });
      sent++; await admin.from("push_subscriptions").update({ last_ok_at: new Date().toISOString() }).eq("id", x.id);
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) { gone++; await admin.from("push_subscriptions").delete().eq("id", x.id); }
      else console.error("push failed", e?.statusCode, e?.body || e?.message);
    }
  }));
  return out({ ok: true, sent, gone });
});
