// Stax pay links for the Citea Motors team portal.
// Managers create a link for a work order; the customer pays on Stax's page; this function
// records the payment on the work order once Stax says it's paid. The API key lives in the
// database vault (an owner saves it in the portal) and never reaches the browser.
// Stax can call /hook/<token>, and the database calls it every 5 minutes while links are open.
// Either way we never trust the call's body: we ask Stax for each open invoice's status ourselves.
import { createClient } from "jsr:@supabase/supabase-js@2";

const API = "https://apiprod.fattlabs.com";
const FN = "https://asobgojrhatjpazgwnjp.supabase.co/functions/v1/stax";
const PAY_BASE = "https://app.staxpayments.com/#/bill/";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const r2 = (n: number) => Math.round(n * 100) / 100;
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function secrets(): Promise<{ key?: string; hook?: string }> {
  const { data } = await admin.rpc("stax_secrets");
  return (data || {}) as { key?: string; hook?: string };
}
async function stax(key: string, method: string, path: string, body?: unknown) {
  const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${key}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { j = { raw: t.slice(0, 300) }; }
  if (!r.ok) {
    const msg = j && (j.message || j.error || (typeof j === "object" ? Object.values(j).flat().filter((x) => typeof x === "string").join(" ") : "")) || `Stax error ${r.status}`;
    const e: any = new Error(r.status === 401 ? "Stax didn't accept the API key. An owner can check it in Settings." : String(msg).slice(0, 300)); e.status = r.status; throw e;
  }
  return j;
}
const payUrl = (inv: any) => {
  for (const k of ["payment_url", "invoice_url", "invoice_link", "link", "url"]) {
    const v = inv && inv[k]; if (typeof v === "string" && /^https:\/\//.test(v)) return v.includes(inv.id) ? v : (v.endsWith("/") ? v + inv.id : v);
  }
  return PAY_BASE + inv.id;
};

// Ask Stax about open links and record anything newly paid. Safe to run any number of times.
async function reconcile(key: string, woId?: string) {
  let q = admin.from("stax_links").select("*").eq("status", "open").gt("created_at", new Date(Date.now() - 60 * 864e5).toISOString()).order("created_at").limit(50);
  if (woId) q = q.eq("wo_id", woId);
  const { data: links } = await q; const done: any[] = [];
  for (const l of links || []) {
    let inv: any;
    try { inv = await stax(key, "GET", `/invoice/${encodeURIComponent(l.invoice_id)}`); }
    catch (e: any) { if (e.status === 404) await admin.from("stax_links").update({ status: "cancelled", stax_status: "NOT FOUND", checked_at: new Date().toISOString() }).eq("id", l.id); continue; }
    const st = String(inv?.status || "").toUpperCase();
    let paid = Number(inv?.total_paid ?? inv?.amount_paid ?? 0);
    if (!(paid > 0) && st === "PAID") paid = Number(inv?.total ?? l.amount);
    paid = r2(Math.min(paid, Number(l.amount)));
    const fresh = r2(paid - Number(l.paid_amount || 0));
    const upd: any = { stax_status: st || null, checked_at: new Date().toISOString() };
    if (st === "DELETED") upd.status = "cancelled";
    if (fresh > 0.004) {
      // claim this amount first so two runs at once can't both record it
      const { data: claimed } = await admin.from("stax_links").update({ paid_amount: paid }).eq("id", l.id).eq("paid_amount", l.paid_amount).select("id");
      if (!claimed || !claimed.length) continue;
      const method = /ach|bank|check/i.test(String(inv?.payment_method?.method || inv?.payment_method_type || "")) ? "other" : "credit";
      const { error } = await admin.from("payments").insert({ wo_id: l.wo_id, amount: fresh, fee: 0, discount: 0, method, kind: l.kind, note: `Stax pay link · invoice ${l.invoice_id}`, received_by: l.created_by });
      if (error) { await admin.from("stax_links").update({ paid_amount: l.paid_amount }).eq("id", l.id); continue; }
      done.push({ wo_id: l.wo_id, amount: fresh });
      if (paid >= Number(l.amount) - 0.004) { upd.status = "paid"; upd.paid_at = new Date().toISOString(); }
    } else if (st === "PAID" && paid >= Number(l.amount) - 0.004) { upd.status = "paid"; upd.paid_at = l.paid_at || new Date().toISOString(); }
    await admin.from("stax_links").update(upd).eq("id", l.id);
  }
  return done;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  const s = await secrets();

  // Stax webhook or the 5-minute check: the token in the address must match
  const hook = url.pathname.match(/\/hook\/([a-f0-9]{32,64})$/);
  if (hook) {
    if (!s.hook || hook[1] !== s.hook || !s.key) return out({ ok: false }, 404);
    try { const done = await reconcile(s.key); return out({ ok: true, recorded: done.length }); }
    catch (e: any) { return out({ ok: false, error: e.message }, 200); }
  }

  // everything else: a signed-in owner or manager
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return out({ error: "Please sign in again." }, 401);
  const { data: me } = await admin.from("profiles").select("id,name,role,active").eq("id", u.user.id).single();
  if (!me?.active || !["owner", "gm"].includes(me.role)) return out({ error: "Pay links are for owners and managers." }, 403);
  let b: any = {}; try { b = await req.json(); } catch { /* empty */ }

  try {
    if (b.action === "status") {
      if (!s.key) return out({ connected: false, owner: me.role === "owner" });
      try {
        const self = await stax(s.key, "GET", "/self");
        const m = self?.merchant || {};
        return out({ connected: true, owner: me.role === "owner", company: m.company_name || m.dba || self?.user?.name || "", sandbox: !!(m.is_sandbox ?? self?.is_sandbox ?? /sandbox/i.test(JSON.stringify(m.options || {}))), webhook: s.hook ? true : false });
      } catch (e: any) { return out({ connected: false, owner: me.role === "owner", error: e.message }); }
    }
    if (b.action === "setup_webhook") {
      if (me.role !== "owner") return out({ error: "Only an owner can do that." }, 403);
      if (!s.key || !s.hook) return out({ error: "Save the Stax API key first." }, 400);
      const target = `${FN}/hook/${s.hook}`; const made: string[] = [];
      for (const event of ["update_invoice", "create_transaction"]) {
        try { await stax(s.key, "POST", "/webhook", { target_url: target, event }); made.push(event); } catch { /* checked every 5 minutes anyway */ }
      }
      return out({ ok: true, events: made });
    }
    if (!s.key) return out({ error: "Stax isn't connected yet. An owner can connect it in Settings.", notConnected: true }, 400);

    if (b.action === "create") {
      const amount = r2(Number(b.amount));
      if (!(amount >= 1) || amount > 50000) return out({ error: "Enter an amount between $1 and $50,000." }, 400);
      const { data: wo } = await admin.from("work_orders").select("id,number,year,make,model,customer_id").eq("id", String(b.wo_id || "")).single();
      if (!wo) return out({ error: "Work order not found." }, 404);
      const { data: c } = wo.customer_id ? await admin.from("customers").select("id,name,phone,email,extra").eq("id", wo.customer_id).single() : { data: null };
      const name = String(c?.name || "Customer").trim(), sp = name.indexOf(" ");
      const extra: any = c?.extra || {};
      let custId: string | undefined = extra.stax_customer_id;
      if (!custId) {
        const phone = String(c?.phone || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
        const cu = await stax(s.key, "POST", "/customer", { firstname: sp > 0 ? name.slice(0, sp) : name, lastname: sp > 0 ? name.slice(sp + 1) : "", ...(c?.email ? { email: c.email } : {}), ...(phone.length === 10 ? { phone } : {}), reference: `Citea customer ${c?.id || ""}`.slice(0, 100) });
        custId = cu?.id;
        if (c?.id && custId) await admin.from("customers").update({ extra: { ...extra, stax_customer_id: custId } }).eq("id", c.id);
      }
      const car = [wo.year, wo.make, wo.model].filter(Boolean).join(" ");
      const label = `${b.kind === "deposit" ? "Deposit for work order" : "Work order"} #${wo.number || ""}`.trim();
      const inv = await stax(s.key, "POST", "/invoice", {
        customer_id: custId, total: amount, url: PAY_BASE, send_now: false,
        meta: { reference: `WO-${wo.number || wo.id}`, memo: `Citea Motors · ${label}${car ? " · " + car : ""}`.slice(0, 250), subtotal: amount, tax: 0,
          lineItems: [{ item: label, details: car, quantity: 1, price: amount }] },
      });
      if (!inv?.id) throw new Error("Stax didn't return an invoice.");
      const link = payUrl(inv);
      const { data: row, error } = await admin.from("stax_links").insert({ wo_id: wo.id, invoice_id: String(inv.id), amount, url: link, kind: b.kind === "deposit" ? "deposit" : "payment", created_by: me.id, stax_status: String(inv.status || "") || null }).select().single();
      if (error) throw new Error(error.message);
      return out({ link: row, phone: c?.phone || "", email: c?.email || "", name });
    }
    if (b.action === "check") {
      const done = await reconcile(s.key, String(b.wo_id || "") || undefined);
      return out({ ok: true, recorded: done });
    }
    if (b.action === "cancel") {
      const { data: l } = await admin.from("stax_links").select("*").eq("id", String(b.id || "")).single();
      if (!l) return out({ error: "Link not found." }, 404);
      if (l.status !== "open") return out({ error: "That link is already " + l.status + "." }, 400);
      await reconcile(s.key, l.wo_id);
      const { data: again } = await admin.from("stax_links").select("status,paid_amount").eq("id", l.id).single();
      if (again?.status !== "open" || Number(again?.paid_amount) > 0) return out({ error: "The customer has already paid on that link, so it can't be cancelled. Refund it in Stax if needed." }, 400);
      try { await stax(s.key, "DELETE", `/invoice/${encodeURIComponent(l.invoice_id)}`); } catch (e: any) { if (e.status !== 404) throw e; }
      await admin.from("stax_links").update({ status: "cancelled" }).eq("id", l.id);
      return out({ ok: true });
    }
    return out({ error: "unknown action" }, 400);
  } catch (e: any) {
    return out({ error: e?.message || String(e) }, 502);
  }
});
