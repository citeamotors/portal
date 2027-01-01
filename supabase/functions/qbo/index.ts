import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Citea Motors <-> QuickBooks Online.
// Managers connect QuickBooks once, send finished work orders as QuickBooks invoices,
// and payments taken on those invoices (e.g. Tap to Pay in GoPayment) flow back into the portal.
const AUTH_URL = "https://appcenter.intuit.com/connect/oauth2";
const TOKEN_URL = "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";
const REVOKE_URL = "https://developer.api.intuit.com/v2/oauth2/tokens/revoke";
const API = "https://quickbooks.api.intuit.com/v3/company/";
const MINOR = "minorversion=75";
const REDIRECT = Deno.env.get("SUPABASE_URL")! + "/functions/v1/qbo-callback";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
// app keys: Edge Function secrets if set, otherwise the server-only qbo_config table
let KEYS = { id: Deno.env.get("QBO_CLIENT_ID") || "", secret: Deno.env.get("QBO_CLIENT_SECRET") || "" };
async function loadKeys() {
  if (KEYS.id && KEYS.secret) return;
  const { data } = await admin.from("qbo_config").select("client_id,client_secret").eq("id", 1).maybeSingle();
  if (data) KEYS = { id: data.client_id, secret: data.client_secret };
}
const CID = () => KEYS.id;
const CSEC = () => KEYS.secret;
const basic = () => "Basic " + btoa(CID() + ":" + CSEC());
const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
const q = (s: string) => String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");

async function tokenCall(body: Record<string, string>, auth?: string) {
  const r = await fetch(TOKEN_URL, { method: "POST", headers: { Authorization: auth || basic(), Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body) });
  const t = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, body: t };
}

async function getAuth() {
  const { data: a } = await admin.from("qbo_auth").select("*").eq("id", 1).maybeSingle();
  if (!a || !a.refresh_token) throw new Error("QuickBooks isn't connected yet. Connect it in Settings.");
  if (a.access_token && new Date(a.access_expires).getTime() > Date.now() + 60000) return a;
  const t = await tokenCall({ grant_type: "refresh_token", refresh_token: a.refresh_token });
  if (!t.ok) throw new Error("QuickBooks connection expired. Reconnect it in Settings.");
  const upd = {
    access_token: t.body.access_token, refresh_token: t.body.refresh_token || a.refresh_token,
    access_expires: new Date(Date.now() + (t.body.expires_in || 3600) * 1000).toISOString(),
    refresh_expires: new Date(Date.now() + (t.body.x_refresh_token_expires_in || 8640000) * 1000).toISOString(),
  };
  await admin.from("qbo_auth").update(upd).eq("id", 1);
  return { ...a, ...upd };
}

async function qb(a: any, method: string, path: string, body?: unknown) {
  const sep = path.includes("?") ? "&" : "?";
  const r = await fetch(API + a.realm_id + "/" + path + sep + MINOR, {
    method, headers: { Authorization: "Bearer " + a.access_token, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const t = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = t?.Fault?.Error?.[0];
    const err: any = new Error(e ? `${e.Message}${e.Detail ? ": " + e.Detail : ""}` : `QuickBooks error ${r.status}`);
    err.code = e?.code; throw err;
  }
  return t;
}
const query = (a: any, sql: string) => qb(a, "GET", "query?query=" + encodeURIComponent(sql));

async function incomeAccount(a: any) {
  const r = await query(a, "select * from Account where AccountType = 'Income' and Active = true maxresults 50");
  const list = r?.QueryResponse?.Account || [];
  return list.find((x: any) => /service/i.test(x.Name)) || list.find((x: any) => /sales/i.test(x.Name)) || list[0];
}
async function ensureItem(a: any, name: string, type: "Service" | "NonInventory") {
  const cached = (a.items || {})[name];
  if (cached) return cached;
  const f = await query(a, `select * from Item where Name = '${q(name)}'`);
  let it = f?.QueryResponse?.Item?.[0];
  if (!it) {
    const acc = await incomeAccount(a);
    if (!acc) throw new Error("No income account found in QuickBooks.");
    it = (await qb(a, "POST", "item", { Name: name, Type: type, IncomeAccountRef: { value: acc.Id } })).Item;
  }
  const items = { ...(a.items || {}), [name]: it.Id };
  a.items = items; await admin.from("qbo_auth").update({ items }).eq("id", 1);
  return it.Id;
}
async function ensureCustomer(a: any, c: any) {
  const name = String(c.name || "Customer").trim().slice(0, 100);
  const f = await query(a, `select * from Customer where DisplayName = '${q(name)}'`);
  const hit = f?.QueryResponse?.Customer?.[0];
  if (hit) return hit.Id;
  const body: any = { DisplayName: name };
  if (c.phone) body.PrimaryPhone = { FreeFormNumber: c.phone };
  if (c.email) body.PrimaryEmailAddr = { Address: c.email };
  try { return (await qb(a, "POST", "customer", body)).Customer.Id; }
  catch (e: any) {
    // the name is taken by a vendor or employee: keep it unique
    if (String(e.code) === "6240") { body.DisplayName = name + " (customer)"; return (await qb(a, "POST", "customer", body)).Customer.Id; }
    throw e;
  }
}

async function syncLinks(a: any, woIds?: string[]) {
  let sel = admin.from("qbo_links").select("*");
  if (woIds && woIds.length) sel = sel.in("wo_id", woIds); else sel = sel.gt("balance", 0.004);
  const { data: links } = await sel;
  const added: any[] = [];
  for (const l of links || []) {
    let inv: any;
    try { inv = (await qb(a, "GET", "invoice/" + l.invoice_id)).Invoice; } catch { continue; }
    const total = r2(inv.TotalAmt), bal = r2(inv.Balance), paidNow = r2(total - bal), diff = r2(paidNow - Number(l.paid || 0));
    if (diff > 0.004) {
      // a credit card surcharge on the invoice is not part of the work order's balance: when the invoice is paid off,
      // record it as the payment's surcharge so the work order lands on exactly $0
      const sur = bal <= 0.004 ? Math.min(r2(Number(l.surcharge || 0)), r2(diff - 0.01)) : 0;
      const amount = r2(diff - Math.max(0, sur));
      // claim the difference first so two syncs can't record the same payment twice
      const { data: claimed } = await admin.from("qbo_links").update({ paid: paidNow, balance: bal, total, synced_at: new Date().toISOString() })
        .eq("wo_id", l.wo_id).eq("paid", l.paid).select();
      if (claimed && claimed.length) {
        const { data: p } = await admin.from("payments").insert({ wo_id: l.wo_id, amount, fee: 0, discount: 0, surcharge: Math.max(0, sur), method: "credit", kind: "payment", note: `GoPayment \u00b7 ${sur > 0 ? "credit card \u00b7 " : ""}QuickBooks invoice #${inv.DocNumber || l.doc_number}` }).select().single();
        if (p) added.push(p);
      }
    } else {
      await admin.from("qbo_links").update({ balance: bal, total, synced_at: new Date().toISOString(), ...(diff < -0.004 ? { paid: paidNow } : {}) }).eq("wo_id", l.wo_id);
    }
  }
  return added;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    await loadKeys();
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ error: "Sign in again." }, 401);
    const { data: prof } = await admin.from("profiles").select("role,active").eq("id", u.user.id).maybeSingle();
    const mgr = !!prof && prof.active && ["owner", "gm"].includes(prof.role);
    if (!mgr) return json({ error: "Only managers can use QuickBooks." }, 403);
    const act = String(body.action || "");

    if (act === "status") {
      const { data: a } = await admin.from("qbo_auth").select("realm_id,company_name,connected_at,refresh_expires").eq("id", 1).maybeSingle();
      return json({ connected: !!(a && a.realm_id), company: a?.company_name || null, connected_at: a?.connected_at || null, keys: !!(CID() && CSEC()) });
    }
    if (act === "connect_url") {
      if (prof.role !== "owner" && prof.role !== "gm") return json({ error: "Only managers can connect QuickBooks." }, 403);
      const state = crypto.randomUUID() + crypto.randomUUID();
      await admin.from("qbo_states").delete().lt("created_at", new Date(Date.now() - 3600000).toISOString());
      await admin.from("qbo_states").insert({ state, user_id: u.user.id });
      const url = AUTH_URL + "?" + new URLSearchParams({ client_id: CID(), response_type: "code", scope: "com.intuit.quickbooks.accounting", redirect_uri: REDIRECT, state });
      return json({ url });
    }
    if (act === "disconnect") {
      const { data: a } = await admin.from("qbo_auth").select("refresh_token").eq("id", 1).maybeSingle();
      if (a?.refresh_token) await fetch(REVOKE_URL, { method: "POST", headers: { Authorization: basic(), Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ token: a.refresh_token }) }).catch(() => {});
      await admin.from("qbo_auth").delete().eq("id", 1);
      return json({ ok: true });
    }

    const a = await getAuth();
    if (act === "send_invoice") {
      const wo = String(body.wo_id || ""); if (!wo) return json({ error: "Missing work order." }, 400);
      const lines = Array.isArray(body.lines) ? body.lines : [];
      if (!lines.length) return json({ error: "This work order has nothing to bill." }, 400);
      const laborItem = await ensureItem(a, "Labor", "Service");
      const partsItem = await ensureItem(a, "Parts", "NonInventory");
      const surLines = lines.filter((l: any) => l.kind === "surcharge");
      const surItem = surLines.length ? await ensureItem(a, "Credit card surcharge", "Service") : "";
      const surcharge = r2(surLines.reduce((s: number, l: any) => s + (Number(l.amount) || 0), 0));
      const custId = await ensureCustomer(a, body.customer || {});
      const Line: any[] = [];
      for (const l of lines) {
        if (l.kind === "discount") continue;
        const qty = Number(l.qty) || 1, amount = r2(l.amount);
        Line.push({ DetailType: "SalesItemLineDetail", Amount: amount, Description: String(l.desc || "").slice(0, 4000),
          SalesItemLineDetail: { ItemRef: { value: l.kind === "surcharge" ? surItem : l.kind === "part" ? partsItem : laborItem }, Qty: qty, UnitPrice: r2(amount / qty), TaxCodeRef: { value: l.taxable && l.kind !== "surcharge" ? "TAX" : "NON" } } });
      }
      const disc = r2(lines.filter((l: any) => l.kind === "discount").reduce((s: number, l: any) => s + Math.abs(Number(l.amount) || 0), 0));
      if (disc > 0) Line.push({ DetailType: "DiscountLineDetail", Amount: disc, DiscountLineDetail: { PercentBased: false } });
      const inv: any = { CustomerRef: { value: custId }, Line, PrivateNote: String(body.memo || "").slice(0, 4000), CustomerMemo: { value: String(body.customer_memo || "").slice(0, 1000) } };
      if (body.customer?.email) inv.BillEmail = { Address: body.customer.email };
      const { data: link } = await admin.from("qbo_links").select("*").eq("wo_id", wo).maybeSingle();
      let saved: any;
      if (link) {
        let cur: any = null; try { cur = (await qb(a, "GET", "invoice/" + link.invoice_id)).Invoice; } catch { cur = null; }
        if (cur) saved = (await qb(a, "POST", "invoice", { ...inv, Id: cur.Id, SyncToken: cur.SyncToken, sparse: false, DocNumber: cur.DocNumber })).Invoice;
      }
      if (!saved) saved = (await qb(a, "POST", "invoice", inv)).Invoice;
      const total = r2(saved.TotalAmt), bal = r2(saved.Balance);
      await admin.from("qbo_links").upsert({ wo_id: wo, invoice_id: saved.Id, doc_number: saved.DocNumber, total, balance: bal, paid: link && link.invoice_id === saved.Id ? link.paid : r2(total - bal), surcharge, sent_by: u.user.id, sent_at: new Date().toISOString(), synced_at: new Date().toISOString() });
      return json({ ok: true, doc_number: saved.DocNumber, total, balance: bal, surcharge, tax: r2(saved.TxnTaxDetail?.TotalTax || 0), updated: !!link });
    }
    if (act === "record_payment") {
      // a payment taken outside QuickBooks (cash, Zelle, a deposit): apply it to this work order's QuickBooks invoice
      const wo = String(body.wo_id || ""), amt = r2(body.amount), ref = String(body.ref || "").slice(0, 21);
      const { data: link } = await admin.from("qbo_links").select("*").eq("wo_id", wo).maybeSingle();
      if (!link) return json({ ok: true, skipped: true });
      const inv = (await qb(a, "GET", "invoice/" + link.invoice_id)).Invoice;
      const pay = Math.min(amt, r2(inv.Balance));
      if (!(pay > 0)) return json({ ok: true, skipped: true, reason: "already paid" });
      // claim it first so the background check doesn't record this same money a second time
      const { data: claimed } = await admin.from("qbo_links").update({ paid: r2(Number(link.paid || 0) + pay) }).eq("wo_id", wo).eq("paid", link.paid).select();
      if (!claimed || !claimed.length) return json({ error: "Busy, try again." });
      try {
        await qb(a, "POST", "payment", { CustomerRef: inv.CustomerRef, TotalAmt: pay, PaymentRefNum: ref || undefined,
          PrivateNote: String(body.note || "Card payment from the team portal").slice(0, 4000),
          Line: [{ Amount: pay, LinkedTxn: [{ TxnId: inv.Id, TxnType: "Invoice" }] }] });
      } catch (e) {
        await admin.from("qbo_links").update({ paid: link.paid }).eq("wo_id", wo);
        throw e;
      }
      const after = (await qb(a, "GET", "invoice/" + link.invoice_id)).Invoice;
      await admin.from("qbo_links").update({ balance: r2(after.Balance), total: r2(after.TotalAmt), paid: r2(after.TotalAmt - after.Balance), synced_at: new Date().toISOString() }).eq("wo_id", wo);
      return json({ ok: true, applied: pay, balance: r2(after.Balance) });
    }
    if (act === "delete_invoice") {
      // remove a work order's QuickBooks invoice (only if nothing has been paid on it)
      const wo = String(body.wo_id || "");
      const { data: link } = await admin.from("qbo_links").select("*").eq("wo_id", wo).maybeSingle();
      if (!link) return json({ ok: true, skipped: true });
      let inv: any = null; try { inv = (await qb(a, "GET", "invoice/" + link.invoice_id)).Invoice; } catch { inv = null; }
      if (inv) {
        if (r2(inv.TotalAmt) - r2(inv.Balance) > 0.004) return json({ error: "That invoice has a payment on it. Remove the payment in QuickBooks first." });
        await qb(a, "POST", "invoice?operation=delete", { Id: inv.Id, SyncToken: inv.SyncToken });
      }
      await admin.from("qbo_links").delete().eq("wo_id", wo);
      return json({ ok: true, deleted: !!inv });
    }
    if (act === "sync") {
      const added = await syncLinks(a, Array.isArray(body.wo_ids) ? body.wo_ids : undefined);
      return json({ ok: true, added });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e: any) {
    return json({ error: e?.message || String(e) }, 200);
  }
});

