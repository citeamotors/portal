// Email tab of the Citea Motors team portal, through Zoho Mail.
// Owners and managers only (checked here with their own sign-in). The Zoho keys stay in the
// database vault: an owner saves the app's client ID and secret in the portal, then taps
// Connect, approves on Zoho's page, and Zoho sends them back to /callback here.
// Every email sent gets the shared signature from mail_settings.
import { createClient } from "jsr:@supabase/supabase-js@2";

const FN = "https://asobgojrhatjpazgwnjp.supabase.co/functions/v1/mail-api";
const CALLBACK = FN + "/callback";
const PORTAL = "https://teams.citeamotors.com/#email";
const SCOPES = "ZohoMail.messages.ALL,ZohoMail.accounts.READ,ZohoMail.folders.READ";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const page = (msg: string) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Citea Motors email</title><body style="font:16px system-ui;padding:40px;max-width:520px;margin:auto"><p>${msg}</p><p><a href="${PORTAL}">Back to the portal</a></p><script>setTimeout(()=>location.href=${JSON.stringify(PORTAL)},2500)</script></body>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const emails = (v: unknown) => String(v ?? "").split(/[,;]+/).map((x) => x.trim()).filter(Boolean);
const okEmail = (e: string) => /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(e) || /^[^<>]*<[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+>$/.test(e);

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let cache: { token: string; until: number } | null = null;

async function secrets() {
  const { data } = await admin.rpc("mail_secrets");
  const s = (data || {}) as Record<string, string>;
  let acct: any = null;
  try { acct = s.zoho_account ? JSON.parse(s.zoho_account) : null; } catch { acct = null; }
  return { id: s.zoho_client_id, secret: s.zoho_client_secret, refresh: s.zoho_refresh_token, acct };
}

async function accessToken(s: any): Promise<string> {
  if (cache && cache.until > Date.now() + 60000) return cache.token;
  const q = new URLSearchParams({ refresh_token: s.refresh, client_id: s.id, client_secret: s.secret, grant_type: "refresh_token" });
  const r = await fetch(`${s.acct.accounts}/oauth/v2/token?${q}`, { method: "POST" });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error("Zoho didn't accept the connection. An owner may need to connect email again.");
  cache = { token: j.access_token, until: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  return cache.token;
}

async function zoho(s: any, path: string, init: RequestInit = {}) {
  const t = await accessToken(s);
  const r = await fetch(`${s.acct.api}${path}`, { ...init, headers: { Authorization: `Zoho-oauthtoken ${t}`, Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}), ...(init.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || (j.status && j.status.code && j.status.code >= 400)) throw new Error(j?.data?.moreInfo || j?.status?.description || `Zoho error ${r.status}`);
  return j.data;
}

async function finishConnect(url: URL) {
  const code = url.searchParams.get("code"), state = url.searchParams.get("state") || "";
  if (url.searchParams.get("error")) return page("Zoho didn't connect: " + esc(url.searchParams.get("error")));
  const { data: who } = await admin.rpc("mail_state_use", { p_state: state });
  if (!who || !code) return page("That link expired. Go back to the portal and tap Connect Zoho Mail again.");
  const accounts = /^https:\/\/accounts\.zoho(cloud)?\.[a-z.]{2,8}$/.test(url.searchParams.get("accounts-server") || "") ? url.searchParams.get("accounts-server")! : "https://accounts.zoho.com";
  const api = accounts.replace("://accounts.", "://mail.");
  const s = await secrets();
  const q = new URLSearchParams({ code, client_id: s.id, client_secret: s.secret, redirect_uri: CALLBACK, grant_type: "authorization_code" });
  const r = await fetch(`${accounts}/oauth/v2/token?${q}`, { method: "POST" });
  const j = await r.json().catch(() => ({}));
  if (!j.refresh_token) return page("Zoho didn't give the portal access (" + esc(j.error || "no refresh token") + "). Check the client ID and secret, then try again.");
  cache = { token: j.access_token, until: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  const tmp = { ...s, refresh: j.refresh_token, acct: { accounts, api } };
  const list = await zoho(tmp, "/api/accounts");
  const a = (list || [])[0];
  if (!a) return page("Connected, but no Zoho mailbox was found for that login.");
  const from = (a.sendMailDetails || []).map((d: any) => ({ address: d.fromAddress, name: d.displayName || "" })).filter((d: any) => d.address);
  await admin.rpc("mail_save", { p_name: "zoho_refresh_token", p_value: j.refresh_token });
  await admin.rpc("mail_save", { p_name: "zoho_account", p_value: JSON.stringify({ accounts, api, id: String(a.accountId), email: a.primaryEmailAddress || a.mailboxAddress, name: a.displayName || "", from }) });
  return page("Email is connected: " + esc(a.primaryEmailAddress || a.mailboxAddress) + ".");
}

function withSignature(html: string, sig: string, name: string) {
  const s = String(sig || "").replace(/\{name\}/g, esc(name));
  return s.trim() ? `${html}<br><br><div class="citea-signature">${s}</div>` : html;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  if (req.method === "GET" && url.pathname.endsWith("/callback")) {
    try { return await finishConnect(url); } catch (e: any) { return page("Couldn't connect: " + esc(e?.message || e)); }
  }

  // who is asking: an owner or manager, with their own sign-in
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return out({ error: "Please sign in again." }, 401);
  const { data: me } = await admin.from("profiles").select("id,name,role,active").eq("id", u.user.id).single();
  if (!me?.active || !["owner", "gm"].includes(me.role)) return out({ error: "Email is for owners and managers." }, 403);
  let b: any = {};
  try { b = await req.json(); } catch { /* empty */ }

  try {
    const s = await secrets();
    if (b.action === "status") {
      return out({ hasClient: !!(s.id && s.secret), connected: !!(s.refresh && s.acct), email: s.acct?.email || null, from: s.acct?.from || [], owner: me.role === "owner", callback: CALLBACK });
    }
    if (b.action === "connect_url") {
      if (me.role !== "owner") return out({ error: "Only an owner can connect email." }, 403);
      if (!s.id || !s.secret) return out({ error: "Save the Zoho client ID and secret first." }, 400);
      const accounts = /^https:\/\/accounts\.zoho(cloud)?\.[a-z.]{2,8}$/.test(String(b.accounts || "")) ? b.accounts : "https://accounts.zoho.com";
      const { data: state } = await admin.rpc("mail_state_new", { p_user: me.id });
      const q = new URLSearchParams({ scope: SCOPES, client_id: s.id, response_type: "code", access_type: "offline", prompt: "consent", redirect_uri: CALLBACK, state });
      return out({ url: `${accounts}/oauth/v2/auth?${q}` });
    }
    if (!s.refresh || !s.acct) return out({ error: "Email isn't connected yet.", notConnected: true }, 400);
    const A = `/api/accounts/${encodeURIComponent(s.acct.id)}`;

    switch (b.action) {
      case "folders": {
        const f = await zoho(s, `${A}/folders`);
        return out({ folders: (f || []).map((x: any) => ({ id: String(x.folderId), name: x.folderName, type: x.folderType, path: x.path, unread: Number(x.unreadCount || 0) })) });
      }
      case "list": {
        const start = Math.max(1, Number(b.start) || 1), limit = Math.min(100, Math.max(1, Number(b.limit) || 40));
        const q = String(b.q || "").trim().slice(0, 200);
        const path = q
          ? `${A}/messages/search?${new URLSearchParams({ searchKey: `entire:${q}`, start: String(start), limit: String(limit), includeto: "true" })}`
          : `${A}/messages/view?${new URLSearchParams({ folderId: String(b.folderId || ""), start: String(start), limit: String(limit), sortorder: "false", includeto: "true" })}`;
        const m = await zoho(s, path);
        return out({ messages: (m || []).map((x: any) => ({ id: String(x.messageId), folderId: String(x.folderId), from: x.fromAddress, sender: x.sender, to: x.toAddress, subject: x.subject, summary: x.summary, time: Number(x.receivedTime || x.sentDateInGMT || 0), unread: String(x.status) === "0", attach: String(x.hasAttachment) === "1", flag: x.flagid })) });
      }
      case "read": {
        const mid = encodeURIComponent(String(b.id)), fid = encodeURIComponent(String(b.folderId));
        const [c, d, at] = await Promise.all([
          zoho(s, `${A}/folders/${fid}/messages/${mid}/content`),
          zoho(s, `${A}/folders/${fid}/messages/${mid}/details`).catch(() => ({})),
          zoho(s, `${A}/folders/${fid}/messages/${mid}/attachmentinfo`).catch(() => ({})),
        ]);
        zoho(s, `${A}/updatemessage`, { method: "PUT", body: JSON.stringify({ mode: "markAsRead", messageId: [String(b.id)] }) }).catch(() => {});
        return out({ html: c?.content || "", from: d?.fromAddress, sender: d?.sender, to: d?.toAddress, cc: d?.ccAddress, subject: d?.subject, time: Number(d?.receivedTime || d?.sentDateInGMT || 0),
          attachments: (at?.attachments || []).map((x: any) => ({ id: String(x.attachmentId), name: x.attachmentName, size: Number(x.attachmentSize || 0) })) });
      }
      case "attachment": {
        const t = await accessToken(s);
        const r = await fetch(`${s.acct.api}${A}/folders/${encodeURIComponent(String(b.folderId))}/messages/${encodeURIComponent(String(b.id))}/attachments/${encodeURIComponent(String(b.attachmentId))}`, { headers: { Authorization: `Zoho-oauthtoken ${t}` } });
        if (!r.ok) throw new Error("Couldn't download that attachment.");
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf.length > 15 * 1024 * 1024) throw new Error("That attachment is too big to open here. Open it in Zoho Mail.");
        let bin = ""; for (let i = 0; i < buf.length; i += 32768) bin += String.fromCharCode(...buf.subarray(i, i + 32768));
        return out({ type: r.headers.get("content-type") || "application/octet-stream", data: btoa(bin) });
      }
      case "send": {
        const to = emails(b.to), cc = emails(b.cc);
        if (!to.length) return out({ error: "Add who it's going to." }, 400);
        const bad = [...to, ...cc].find((e) => !okEmail(e));
        if (bad) return out({ error: `"${bad}" isn't an email address.` }, 400);
        if (to.length + cc.length > 50) return out({ error: "That's too many people for one email." }, 400);
        const subject = String(b.subject || "").slice(0, 500);
        const body = String(b.html || "").slice(0, 200000);
        const { data: set } = await admin.from("mail_settings").select("signature").eq("id", 1).single();
        const from = (s.acct.from || []).some((f: any) => f.address === b.from) ? b.from : s.acct.email;
        const msg: any = { fromAddress: from, toAddress: to.join(","), subject, content: withSignature(body, set?.signature || "", me.name || ""), mailFormat: "html", askReceipt: "no" };
        if (cc.length) msg.ccAddress = cc.join(",");
        if (b.replyTo) await zoho(s, `${A}/messages/${encodeURIComponent(String(b.replyTo))}`, { method: "POST", body: JSON.stringify({ ...msg, action: "reply" }) });
        else await zoho(s, `${A}/messages`, { method: "POST", body: JSON.stringify(msg) });
        await admin.from("app_activity").insert({ user_id: me.id, kind: "email", detail: `sent "${subject.slice(0, 80)}" to ${to.length + cc.length} recipient(s)` }).then(() => {}, () => {});
        return out({ ok: true });
      }
      case "mark": {
        const mode = b.read ? "markAsRead" : "markAsUnread";
        await zoho(s, `${A}/updatemessage`, { method: "PUT", body: JSON.stringify({ mode, messageId: [String(b.id)] }) });
        return out({ ok: true });
      }
      default: return out({ error: "unknown action" }, 400);
    }
  } catch (e: any) {
    return out({ error: e?.message || String(e) }, 502);
  }
});
