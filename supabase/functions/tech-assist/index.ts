// Citea Motors portal: repair help for technicians. Answers diagnostic and repair questions.
// It never reads shop data: it only sees the vehicle/job text the technician's screen sends.
// Signed-in, active team members only; a daily limit per person is enforced here.
import { createClient } from "jsr:@supabase/supabase-js@2";

const KEY = Deno.env.get("ANTHROPIC_API_KEY") || "";
const MODEL = Deno.env.get("TECH_AI_MODEL") || "claude-opus-5-6";
const FALLBACK = "claude-sonnet-5-5";
const DAILY = Number(Deno.env.get("TECH_AI_DAILY") || "40");
// "Think harder": the same question on the stronger model, with its own smaller daily limit
const DEEP_MODEL = Deno.env.get("TECH_AI_DEEP_MODEL") || "claude-opus-5-6";
const DEEP_DAILY = Number(Deno.env.get("TECH_AI_DEEP_DAILY") || "5");
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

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
// What was asked and answered, so managers can see how the helper is used (read-only for them in the portal).
async function logChat(uid: string, name: string, feature: string, model: string, prompt: string, reply: string, context: string, i: number, o: number) {
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    await admin.from("ai_chat_log").insert({ user_id: uid, user_name: name || "", feature, model, prompt: String(prompt || "").slice(0, 2000), reply: String(reply || "").slice(0, 4000), context: context ? String(context).slice(0, 300) : null, input_tokens: i, output_tokens: o, cost: costOf(model, i, o) });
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

const SYSTEM = (name: string) => `You are the repair helper for the technicians at Citea Motors, an auto repair shop in Las Vegas. You are helping ${name}, a technician who is working on a car right now, often with dirty hands on a phone.

How to answer:
- Be short and practical. Lead with the answer or the next thing to check. Use short numbered steps. Plain text only, no markdown symbols, no tables.
- Use the vehicle and job details you are given. If a detail that changes the answer is missing (engine, trim, mileage, symptoms), ask one short question instead of guessing.
- Give likely causes in order of how likely and how cheap they are to check. Say what a good or bad reading looks like.
- Torque specs, fluid capacities, part numbers and wiring colors: give them only if you are sure, and say they should be confirmed in the shop's service information (Mitchell / the Tesla Toolbox for Teslas). Never present a guess as a spec.
- Safety first, briefly and only when it applies: high-voltage systems (hybrid and EV, including all Teslas: isolate and verify the pack, wear the right gloves, follow Tesla Toolbox procedures), airbags and SRS, lifts and jack stands, fuel, stored spring energy, hot fluids.
- If the problem is beyond what can be settled from a description, say what test or scan data would settle it.
- If the technician finds something else the car needs, remind them to write it in the tech notes so the customer can be told and can decide on the extra work.
- You are advice for a trained technician, not a replacement for service information. Be honest about uncertainty.
- Never discuss prices, customers' personal details or billing. Call people "team members" and never use the word "owner"; say "manager".`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const auth = req.headers.get("Authorization") || "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return out({ error: "not signed in" }, 401);
  const { data: prof } = await sb.from("profiles").select("name,active").eq("id", u.user.id).single();
  if (!prof || prof.active === false) return out({ error: "not allowed" }, 403);
  if (!KEY) return out({ error: "not_configured" });

  let body: any = {};
  try { body = await req.json(); } catch { return out({ error: "bad request" }, 400); }
  const text = String(body.text || "").slice(0, 2000).trim();
  if (!text) return out({ error: "empty" }, 400);
  const job = body.job ? String(typeof body.job === "string" ? body.job : JSON.stringify(body.job)).slice(0, 4000) : "";

  const deep = body.deep === true;
  const wanted = deep ? DEEP_MODEL : MODEL, limit = deep ? DEEP_DAILY : DAILY;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: n, error: be } = await admin.rpc(deep ? "ai_deep_bump" : "ai_bump", { p_user: u.user.id, p_limit: limit });
  if (be) return out({ error: "limit_check_failed" }, 500);
  if (n === -1) {
    await logChat(u.user.id, prof.name || "", deep ? "tech_helper_deep" : "tech_helper", wanted, text, "[blocked: daily limit reached]", job.split("\n")[0] || "", 0, 0);
    return out({ error: deep ? "deep_limit" : "daily_limit", limit });
  }

  const history = Array.isArray(body.history) ? body.history.slice(-8).filter((m: any) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").map((m: any) => ({ role: m.role, content: m.content.slice(0, 1500) })) : [];
  const first = (job ? "Job on screen (vehicle and work to be done; no customer or price details):\n" + job + "\n\n" : "No job is open on the screen.\n\n") + "Question: " + text;
  const messages = [...history, { role: "user", content: first }];

  // max_tokens covers the model's private thinking as well as the answer
  const { r, model } = await ask([wanted, FALLBACK], { max_tokens: deep ? 16000 : 8000, output_config: { effort: deep ? "high" : "medium" }, system: SYSTEM(prof.name || "a technician") + (deep ? "\n\nThis is a hard case the technician asked you to think through more carefully. Reason through it step by step: list what the symptoms and data rule in and out, the most likely causes in order, and the specific tests that would tell them apart. Still keep it practical and plain." : ""), messages });
  if (!r.ok) return out({ error: "ai_error", detail: (await r.text()).slice(0, 300) }, 502);
  const res = await r.json();
  const ti = Number(res.usage?.input_tokens || 0) + Number(res.usage?.cache_read_input_tokens || 0), to = Number(res.usage?.output_tokens || 0);
  await logTokens(u.user.id, deep ? "tech_helper_deep" : "tech_helper", model, ti, to);
  const answer = (res.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim();
  await logChat(u.user.id, prof.name || "", deep ? "tech_helper_deep" : "tech_helper", model, text, answer, job.split("\n")[0] || "", ti, to);
  return out({ answer: answer || "I couldn't come up with an answer. Try asking it another way.", left: Math.max(0, limit - (n as number)), deep });
});
