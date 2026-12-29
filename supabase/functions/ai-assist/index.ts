// Citea Motors portal AI assistant. Understands plain speech, looks things up with the
// signed-in team member's own access (database rules apply), and answers with
// portal commands that the page runs through its normal screens.
import { createClient } from "jsr:@supabase/supabase-js@2";

const KEY = Deno.env.get("ANTHROPIC_API_KEY") || "";
const MODEL = Deno.env.get("AI_MODEL") || "claude-opus-5-6";
const FALLBACK = "claude-haiku-5-5";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const COMMANDS = `Portal commands (write each exactly in this style, one per item):
- go to calendar | go to tech board | go to customers | go to inventory | go to reports | go to timesheets | go to time clock | go to team | go to training | go to settings | go to work in progress
- search <text>
- new work order for <name>, <phone>, <year make model>, vin <vin>, mileage <n>, concern <text>
- open <customer name or vehicle>     (opens their work order; most other commands need a work order open)
- add labor <description> <hours> hours | add labor <description> flat <price>
- add part <name> $<price> | add part <qty> <name> at <price>
- concern <text> | mileage <n> | vehicle <year make model> | assign to <team member> | mark urgent
- mark approved | mark in progress | waiting on parts | mark ready for pickup
- note <text> | discount <n> percent | discount $<n> | remove last part
- save | send for approval | text the customer link | text ready for pickup
- record payment <amount> cash|card|zelle|check | deposit <amount> <method> | what's the total
- book appointment for <name> <day> at <time>, <concern>`;

const SYSTEM = (name: string, today: string) => `You are the assistant inside the Citea Motors team portal (an auto repair shop in Las Vegas). You are helping ${name}. Today is ${today}.
You do tasks by returning portal commands, and you answer questions using the lookup tools. Keep spoken replies short (one or two sentences), plain and friendly.

${COMMANDS}

Rules:
- Only use the commands above. Put them in order; if a task needs a work order that is not already open, first add "open <name>" (or "new work order ...").
- Never invent prices, hours, phone numbers or VINs. Use what the person said, or ask.
- If the request is unclear or a needed detail is missing, return no commands and ask one short question.
- Work order status names in the data and what the board calls them: estimate = Estimates; approved = Approved (in the queue); in_progress = In progress; waiting_parts = Waiting (the "wait" field says why: parts, customer or diag); qc = Final QC; completed = Ready for pickup; picked_up = Picked up (gone). Count with these exact meanings.
- Shop pricing for new work orders (from Dec 10, 2026): labor $199/hr ($229/hr for Tesla); a one-hour diagnosis is $199 ($229 Tesla); credit cards get a 3.5% surcharge. Work orders written before then keep their old rate ($179, Tesla $199).
- Customer texts always go through Google Voice (the text commands already do this).
- Call people "team members". Do not use the word "owner"; say "manager".
- Money questions (sales, revenue, fees, what is owed, payments taken in): call shop_numbers first and answer from what it returns. Say which dates and which work orders the number covers (for example "on picked-up cars" or "on everything past estimate"). Money actually earned means picked-up work orders or payments collected; estimates are not income. The shop's own cars are listed apart and are not customer income. If shop_numbers says the person does not have access, tell them that and stop.
- If you still cannot answer after using the tools, say plainly what you could not see. Do not send them to another page unless that page really has the answer.
- Always finish by calling the respond tool exactly once, even for a plain answer or a question back. Never reply with plain text: commands only run when they are in the respond tool.`;

const TOOLS = [
  { name: "find_customers", description: "Find customers by name or phone.", input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "find_work_orders", description: "Find work orders by customer name, vehicle, VIN or work order number. Returns status and vehicle.", input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "open_work_orders", description: "List every open work order (not picked up), newest first, with status and wait reason. Use it to count cars by status.", input_schema: { type: "object", properties: {} } },
  { name: "appointments", description: "List appointments for a date (YYYY-MM-DD).", input_schema: { type: "object", properties: { date: { type: "string" } }, required: ["date"] } },
  { name: "find_parts", description: "Find parts in inventory by name or part number (shows quantity on the shelf and price).", input_schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } },
  { name: "shop_numbers", description: "Money numbers worked out by the portal from the work orders, the same way the screens add them up: labor, parts, shop supplies fee, hazardous waste fee, discounts, tax, totals, payments collected and balance due, split by work order status and by technician, plus the payments taken in during the dates. Use it for any question about sales, revenue, income, fees, what customers owe, averages, or who brought in what. Dates are YYYY-MM-DD and go by the work order's date; leave both out for all time. Set rows to true to also get one line per work order (up to 150).", input_schema: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, rows: { type: "boolean" } } } },
  { name: "respond", description: "Final answer: what to say and the portal commands to run.", input_schema: { type: "object", properties: { say: { type: "string" }, commands: { type: "array", items: { type: "string" } } }, required: ["say", "commands"] } },
];

// $ per million tokens (input, output). Haiku 5.5 rate is for prompts up to 100k tokens.
const PRICES: Record<string, [number, number]> = { "claude-haiku-5-5": [0.10, 0.50], "claude-sonnet-5-5": [2, 10], "claude-opus-5-5": [4, 20], "claude-opus-5-6": [4, 20] };
const costOf = (m: string, i: number, o: number) => { const p = PRICES[m] || [2, 10]; return (i * p[0] + o * p[1]) / 1e6; };
async function logTokens(uid: string, feature: string, model: string, i: number, o: number) {
  if (!i && !o) return;
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await admin.from("ai_token_log").insert({ user_id: uid, feature, model, input_tokens: i, output_tokens: o, cost: costOf(model, i, o) });
  } catch (_) { /* never block an answer over logging */ }
}
// What was asked and answered, so managers can see how the assistant is used (read-only for them in the portal).
async function logChat(uid: string, name: string, feature: string, model: string, prompt: string, reply: string, context: string, cmds: string[] | null, i: number, o: number) {
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await admin.from("ai_chat_log").insert({ user_id: uid, user_name: name || "", feature, model, prompt: String(prompt || "").slice(0, 2000), reply: String(reply || "").slice(0, 4000), context: context ? String(context).slice(0, 300) : null, commands: cmds && cmds.length ? cmds : null, input_tokens: i, output_tokens: o, cost: costOf(model, i, o) });
  } catch (_) { /* never block an answer over logging */ }
}

// One call to the model. If Anthropic rejects the request for the main model (400/403/404), the older model answers instead,
// so team members are never left without an answer. The model that really answered is what gets logged.
async function ask(models: string[], req: Record<string, unknown>) {
  let r!: Response, model = models[0];
  for (model of models) {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, ...req }),
    });
    if (r.ok || ![400, 403, 404].includes(r.status)) break;
    console.error("model rejected", model, r.status, (await r.clone().text()).slice(0, 300));
  }
  return { r, model };
}

const like = (q: string) => "%" + String(q || "").replace(/[%_,()]/g, " ").trim() + "%";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const auth = req.headers.get("Authorization") || "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return out({ error: "not signed in" }, 401);
  const { data: prof } = await sb.from("profiles").select("name,role,active").eq("id", u.user.id).single();
  if (!prof || prof.active === false || prof.role === "tech") return out({ error: "not allowed" }, 403);
  if (!KEY) return out({ error: "not_configured" });

  let body: any = {};
  try { body = await req.json(); } catch { return out({ error: "bad request" }, 400); }
  const text = String(body.text || "").slice(0, 1500);
  if (!text) return out({ error: "empty" }, 400);
  const today = String(body.today || new Date().toISOString().slice(0, 10));
  const ctx = `Screen: ${String(body.page || "").slice(0, 40)}\nOpen work order: ${body.wo ? JSON.stringify(body.wo).slice(0, 3000) : "none"}`;
  const shortCtx = `Screen: ${String(body.page || "").slice(0, 40)}` + (body.wo && body.wo.number ? ` | RO #${body.wo.number}` : "");

  const run = async (name: string, a: any) => {
    if (name === "find_customers") {
      const q = like(a.query), digits = String(a.query || "").replace(/\D/g, "");
      let r = sb.from("customers").select("id,name,phone").limit(8);
      r = digits.length >= 4 ? r.ilike("phone", "%" + digits.slice(-4) + "%") : r.ilike("name", q);
      const { data, error } = await r; return error ? { error: error.message } : data;
    }
    if (name === "find_work_orders") {
      const q = like(a.query);
      const { data: cs } = await sb.from("customers").select("id,name").ilike("name", q).limit(10);
      const ids = (cs || []).map((c: any) => c.id);
      const cols = "id,number,title,status,year,make,model,vin,date,customer_id";
      const ors = [`title.ilike.${q}`, `model.ilike.${q}`, `make.ilike.${q}`, `vin.ilike.${q}`];
      if (/^\d+$/.test(String(a.query).trim())) ors.push(`number.eq.${String(a.query).trim()}`);
      if (ids.length) ors.push(`customer_id.in.(${ids.join(",")})`);
      const { data, error } = await sb.from("work_orders").select(cols).or(ors.join(",")).order("date", { ascending: false }).limit(10);
      if (error) return { error: error.message };
      const names = new Map((cs || []).map((c: any) => [c.id, c.name]));
      return (data || []).map((w: any) => ({ ...w, customer: names.get(w.customer_id) || undefined }));
    }
    if (name === "open_work_orders") {
      const { data, error } = await sb.from("work_orders").select("number,title,status,wait:extra->>waitReason,year,make,model,customer_id,date").neq("status", "picked_up").or("is_sample.is.null,is_sample.eq.false").order("date", { ascending: false }).limit(150);
      if (error) return { error: error.message };
      const ids = [...new Set((data || []).map((w: any) => w.customer_id).filter(Boolean))];
      const { data: cs } = ids.length ? await sb.from("customers").select("id,name").in("id", ids) : { data: [] };
      const names = new Map((cs || []).map((c: any) => [c.id, c.name]));
      const counts: Record<string, number> = {};
      for (const w of data || []) { const k = w.status === "waiting_parts" ? "waiting_parts (" + (w.wait || "no reason") + ")" : w.status; counts[k] = (counts[k] || 0) + 1; }
      return { total_open: (data || []).length, counts_by_status: counts,
        cars: (data || []).map((w: any) => ({ wo: w.number, status: w.status, wait: w.wait || undefined, car: [w.year, w.make, w.model].filter(Boolean).join(" "), customer: names.get(w.customer_id), job: String(w.title || "").slice(0, 60) })) };
    }
    if (name === "appointments") {
      const { data, error } = await sb.from("appointments").select("date,start,mins,vehicle,concern,status,customer_id").eq("date", a.date).order("start").limit(30);
      if (error) return { error: error.message };
      const ids = [...new Set((data || []).map((x: any) => x.customer_id).filter(Boolean))];
      const { data: cs } = ids.length ? await sb.from("customers").select("id,name").in("id", ids) : { data: [] };
      const names = new Map((cs || []).map((c: any) => [c.id, c.name]));
      return (data || []).map((x: any) => ({ ...x, customer: names.get(x.customer_id) }));
    }
    if (name === "find_parts") {
      const q = like(a.query);
      const { data, error } = await sb.from("inventory").select("part_no,description,location,qty,price").or(`description.ilike.${q},part_no.ilike.${q}`).limit(10);
      return error ? { error: error.message } : data;
    }
    return { error: "unknown tool" };
  };

  // Tools the page itself answers (it already holds the work orders and adds them up): the function hands the request
  // back to the page, and the page sends the conversation and its answer in again.
  const CLIENT_TOOLS = new Set(["shop_numbers"]);
  const resume = body.resume && typeof body.resume === "object" && JSON.stringify(body.resume).length < 400000 ? body.resume : null;
  const history = Array.isArray(body.history) ? body.history.slice(-6).filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").map((m: any) => ({ role: m.role, content: m.content.slice(0, 800) })) : [];
  let messages: any[] = [...history, { role: "user", content: ctx + "\n\nRequest: " + text }];
  let step0 = 0;
  if (resume && Array.isArray(resume.messages) && Array.isArray(resume.results) && resume.messages.length && resume.messages.length < 40
      && resume.messages.every((m: any) => m && (m.role === "user" || m.role === "assistant"))) {
    const last = resume.messages[resume.messages.length - 1];
    const want = new Set((Array.isArray(last.content) ? last.content : []).filter((c: any) => c.type === "tool_use").map((c: any) => c.id));
    const results = resume.results.filter((x: any) => x && want.has(x.tool_use_id)).map((x: any) => ({ type: "tool_result", tool_use_id: String(x.tool_use_id), content: String(x.content || "").slice(0, 60000) }));
    if (last.role === "assistant" && results.length === want.size && want.size) { messages = [...resume.messages, { role: "user", content: results }]; step0 = Math.min(5, Math.max(1, Number(resume.step) || 1)); }
  }
  let tin = 0, tout = 0, model = MODEL;
  const done = async (b: any, st = 200) => {
    await logTokens(u.user.id, "assistant", model, tin, tout);
    await logChat(u.user.id, prof.name || "", "assistant", model, text, b && (b.say || (b.error ? "[error: " + b.error + "]" : "")), shortCtx, b && b.commands ? b.commands : null, tin, tout);
    return out(b, st);
  };
  if (step0 && typeof resume.model === "string" && [MODEL, FALLBACK].includes(resume.model)) model = resume.model;
  for (let step = step0; step < 7; step++) {
    // later steps stay on whichever model answered the first one; max_tokens covers private thinking too
    const got = await ask(step ? [model] : [MODEL, FALLBACK], { max_tokens: 8000, output_config: { effort: "low" }, system: SYSTEM(prof.name || "a team member", today), tools: TOOLS, tool_choice: { type: "auto" }, messages });
    const r = got.r; model = got.model;
    if (!r.ok) return done({ error: "ai_error", detail: (await r.text()).slice(0, 300) }, 502);
    const res = await r.json();
    tin += Number(res.usage?.input_tokens || 0) + Number(res.usage?.cache_read_input_tokens || 0) + Number(res.usage?.cache_creation_input_tokens || 0); tout += Number(res.usage?.output_tokens || 0);
    messages.push({ role: "assistant", content: res.content });
    const uses = (res.content || []).filter((c: any) => c.type === "tool_use");
    const fin = uses.find((c: any) => c.name === "respond");
    if (fin) return done({ say: String(fin.input.say || ""), commands: (fin.input.commands || []).map(String).slice(0, 15) });
    if (!uses.length) return done({ say: (res.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join(" ").trim() || "I couldn't answer that one. Try asking it another way.", commands: [] });
    const results = [];
    const mine = uses.filter((c: any) => CLIENT_TOOLS.has(c.name));
    if (mine.length) {
      // answer the server-side lookups now, and let the page fill in its own
      for (const t of uses) if (!CLIENT_TOOLS.has(t.name)) results.push({ tool_use_id: t.id, content: JSON.stringify(await run(t.name, t.input || {})).slice(0, 14000) });
      await logTokens(u.user.id, "assistant", model, tin, tout);
      return out({ need: mine.map((c: any) => ({ id: c.id, name: c.name, input: c.input || {} })), carry: { messages, results, step: step + 1, model } });
    }
    for (const t of uses) results.push({ type: "tool_result", tool_use_id: t.id, content: JSON.stringify(await run(t.name, t.input || {})).slice(0, 14000) });
    messages.push({ role: "user", content: results });
  }
  return done({ say: "That took too many steps. Try asking a smaller piece.", commands: [] });
});
