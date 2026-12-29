/* Citea Motors portal PRACTICE: the coach. It watches the made-up data in this browser and walks a team member
   through one car at the front desk. It plays the customer and the technician. Nothing here reaches the real portal. */
(function(){
  "use strict";
  var P = window.__practice; if(!P) return;
  var LS = "citeap-coach";
  var st = {}; try{ st = JSON.parse(localStorage.getItem(LS) || "{}"); }catch(e){ st = {}; }
  st.miss = st.miss || {}; if(st.open === undefined) st.open = window.innerWidth > 700;
  function keep(){ try{ localStorage.setItem(LS, JSON.stringify(st)); }catch(e){} }
  var $ = function(s, r){ return (r || document).querySelector(s); };
  var esc = function(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){ return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); };
  var r2 = function(n){ return Math.round(n * 100) / 100; };

  // ---------- reading the practice data ----------
  function car(){ var d = P.db(); var list = (d.work_orders || []).filter(function(w){ return !w.is_sample; }); return (st.wo && list.find(function(w){ return w.id === st.wo; })) || list[list.length - 1]; }
  function custOf(w){ return (P.db().customers || []).find(function(c){ return c.id === w.customer_id; }) || {}; }
  function ests(w){ return (P.db().estimate_requests || []).filter(function(r){ return r.wo_id === w.id; }).sort(function(a, b){ return String(a.created_at).localeCompare(String(b.created_at)); }); }
  function approved(w){ return ests(w).filter(function(r){ return r.status === "approved"; }).pop(); }
  function total(w){
    var rate = Number(w.rate) || (/tesla/i.test(w.make || "") ? 199 : 179), lab = 0, parts = 0;
    (w.labor || []).forEach(function(l){ if(!l || !l[0] || l[5]) return; lab += l[2] != null && l[2] !== "" ? Number(l[2]) : Number(l[1] || 0) * rate; });
    (w.parts || []).forEach(function(p){ if(!p || p.declined) return; parts += Number(p.qty || 0) * Number(p.price || 0); });
    var f = (w.extra || {}).fees || {}, fees = (f.supplies ? 14 : 0) + (f.hazmat ? 9 : 0);
    return r2(lab + parts + r2(parts * 0.08375) + fees);
  }
  function jobs(w){ var k = {}; (w.labor || []).forEach(function(l){ if(l && l[0] && !l[6]) k[l[4] || l[0]] = 1; }); return Object.keys(k).length; }
  function paid(w){ return r2((P.db().payments || []).filter(function(p){ return p.wo_id === w.id && !p.voided_at && p.kind !== "refund"; }).reduce(function(s, p){ return s + Number(p.amount || 0); }, 0)); }
  function sheet(w){ return (P.db().worksheets || []).find(function(x){ return x.wo_id === w.id; }); }
  function touch(w){ w.updated_at = new Date().toISOString(); }
  function act(fn){ fn(); P.save(); keep(); setTimeout(function(){ location.reload(); }, 150); }

  // before "Create work order" the car only exists on the screen: read the form so the checklist ticks as they type
  function form(){ var v = function(id){ var e = document.getElementById(id); return e ? String(e.value || "") : ""; }; var jb = document.querySelector(".jblk"), ins = jb ? Array.prototype.slice.call(jb.querySelectorAll("input")) : [];
    var parts = 0; ins.forEach(function(p, i){ if(/^Add a part/.test(p.placeholder || "") && p.value.trim() && ins[i + 2] && Number(ins[i + 2].value) > 0) parts++; });
    return {name: v("cName"), phone: v("cPhone"), src: v("cSrc"), ok: !!(document.getElementById("cTextOk") || {}).checked, vin: v("vVin"), miles: v("vMiles"), title: v("wTitle"),
      job: ins[0] ? ins[0].value.trim() : "", hours: ins[1] ? Number(ins[1].value) : 0, parts: parts}; }
  // ---------- the car's story: each stage has checks; the first unfinished check is "now" ----------
  var STAGES = [
    {t: "Write up the car", checks: function(w, c){ var f = w ? {name: c.name, phone: c.phone, src: (c.extra || {}).heardFrom, ok: (c.extra || {}).textOk, vin: w.vin, miles: w.mileage, title: w.title} : form(); return [
      ["Tap + Work order and type the customer: Maria Lopez", /maria/i.test(f.name || "")],
      ["Mobile number: (702) 555-0142", String(f.phone || "").replace(/\D/g, "").length === 10],
      ["How she heard about us: Google", !!f.src],
      ["Tick Text message OK", !!f.ok],
      ["VIN: type 1HGCV1F34JA123456, then Decode typed VIN", String(f.vin || "").replace(/\s/g, "").length === 17],
      ["Mileage in: 84,210", Number(String(f.miles || "").replace(/\D/g, "")) > 0],
      ["Concern, the way she said it", String(f.title || "").trim().length >= 15]]; }},
    {t: "Build the estimate", checks: function(w){ var l = ((w && w.labor) || []).filter(function(x){ return x && x[0]; })[0], ps = ((w && w.parts) || []).filter(function(p){ return p && p.desc && Number(p.price) > 0; }), f = w ? null : form();
      return [
      ["Job: Replace front brake pads and rotors", w ? !!l : !!f.job],
      ["Bill hours: 1.8", w ? !!l && Number(l[1]) === 1.8 : f.hours === 1.8],
      ["Part: Front brake pads, $89", w ? ps.length >= 1 : f.parts >= 1],
      ["Part: Front rotors (pair), $210", w ? ps.length >= 2 : f.parts >= 2],
      ["Tap Create work order", !!w]]; }},
    {t: "Get approval", checks: function(w){ var e = w ? ests(w) : []; return [
      ["Send the estimate: Copy & open Google Voice", e.length > 0 && !!st.gv],
      ["Maria approves and signs", !!w && !!approved(w), "sim:approve"]]; }},
    {t: "Send it to a technician", checks: function(w){ return [
      ["Lead technician: pick a name, or leave it on Pick automatically", !!w && (!!w.assignee || !!st.auto), "sim:auto"],
      ["The technician works on the car", !!st.notes, "sim:notes"]]; }},
    {t: "Tech notes: what else the car needs", checks: function(w){ var a = w && approved(w), up = !!w && !!a && total(w) - Number(a.approved_total || 0) > 0.05;
      return [
      ["Open the Technician worksheet and read the tech notes", !!w && !!(w.extra || {}).wsViewedAt],
      ["Maria wants the rear brakes. Add a job: Replace rear brake pads and rotors, 1.5 hrs, parts $180", !!w && jobs(w) >= 2],
      ["Send the updated estimate through Google Voice", !!w && jobs(w) >= 2 && !!st.sent2],
      ["Maria approves the new total", !!w && jobs(w) >= 2 && !!a && !up && !!st.sent2, "sim:approve"],
      ["The technician finishes the car", !!st.done, "sim:done"]]; }},
    {t: "Ready for pickup", checks: function(w){ var x = (w && w.extra) || {}; return [
      ["1 \u00b7 Open the Technician worksheet", !!st.done && Number(x.wsViewedAt || 0) > Number(st.done || 0)],
      ["2 \u00b7 Notify customer: vehicle is ready", !!st.done && Number(x.readyTextAt || 0) > Number(st.done || 0)],
      ["3 \u00b7 Take payment for the full balance", !!w && !!st.done && paid(w) > 0 && paid(w) >= total(w) - 0.05],
      ["Tap Vehicle picked up and have Maria sign", !!w && (w.status === "picked_up" || !!x.pickup)]]; }}
  ];
  var WHY = {
    early: "Work started before the customer approved. No work starts until the work order says Approved. Move it back and wait for the approval.",
    hours: "Check the bill hours. The labor guide says 1.8 for this job.",
    short: "The payment is less than the balance. A car does not leave with a balance unless a manager says yes."
  };

  // ---------- the coach plays the customer and the technician ----------
  var SIM = {
    approve: {label: "Maria approves and signs", run: function(w){ var e = ests(w).pop(); if(!e) return;
      e.status = "approved"; e.approved_total = (e.snapshot || {}).total != null ? e.snapshot.total : total(w); e.approved_jobs = ((e.snapshot || {}).jobs || []).map(function(j){ return j.key; }); e.declined_jobs = [];
      e.signer_name = "Maria Lopez"; e.decided_at = new Date().toISOString(); e.seen_at = e.decided_at; e.updated_at = e.decided_at;
      if(w.status === "estimate") w.status = "approved"; touch(w); }},
    auto: {label: "Leave it on Pick automatically", run: function(w){ st.auto = true; if(!w.assignee){ w.assignee = "p-alex"; touch(w); } }},
    notes: {label: "The technician does the front brakes", run: function(w){ st.notes = Date.now(); if(!w.assignee) w.assignee = "p-alex"; w.status = "in_progress";
      var s = sheet(w); if(!s){ s = {wo_id: w.id, data: {}, progress: 0, created_at: new Date().toISOString()}; P.db().worksheets.push(s); }
      s.data = s.data || {}; s.data.notes = "Front pads and rotors replaced. Rear pads at 2 mm and rear rotors scored. Needs rear brake pads and rotors."; s.updated_at = new Date().toISOString();
      w.extra = w.extra || {}; delete w.extra.wsViewedAt; touch(w); }},
    done: {label: "The technician finishes the car", run: function(w){ st.done = Date.now(); w.status = "completed"; w.done = true; w.completed_at = Date.now(); touch(w); }}
  };

  // ---------- panel ----------
  var css = document.createElement("style");
  css.textContent = ".v-panel{z-index:10030!important}#pc{position:fixed;right:14px;bottom:14px;z-index:10020;width:340px;max-width:calc(100vw - 28px);font:14px/1.45 Montserrat,Arial,sans-serif;color:#111;background:#fff;border:1px solid #111;border-top:8px solid #D40000;box-shadow:0 8px 28px rgba(0,0,0,.28)}"
    + "#pc header{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid #DADAD7;cursor:pointer}#pc header b{font-size:11px;letter-spacing:.14em;text-transform:uppercase}#pc header span{margin-left:auto;font-size:12px;color:#686868}"
    + "#pc .mini{display:none;padding:8px 12px;font-weight:600;font-size:13.5px;cursor:pointer}#pc.min .mini{display:block}#pc.min.alert .mini{background:#D40000;color:#fff}"
    + "#pc .bd{padding:12px;max-height:min(58vh,520px);overflow:auto}#pc.min .bd{display:none}#pc.min header{border-bottom:0}"
    + "#pc .now{font-weight:600;font-size:15px;margin:0 0 8px}#pc .say{border-left:5px solid #111;padding:2px 0 2px 10px;color:#3D3D3D;margin:0 0 10px}#pc p{margin:0 0 8px}"
    + "#pc ol{list-style:none;margin:0;padding:0}#pc li{display:flex;gap:8px;padding:4px 0;color:#686868}#pc li.ok{color:#1E7F4F}#pc li.cur{color:#111;font-weight:600}"
    + "#pc li i{flex:none;width:18px;height:18px;border:2px solid currentColor;font-style:normal;font-size:12px;line-height:14px;text-align:center}"
    + "#pc .warn{background:#D40000;color:#fff;padding:8px 10px;margin:0 0 10px;font-weight:600}"
    + "#pc button.sim{width:100%;margin-top:10px;padding:11px;border:0;background:#111;color:#fff;font:600 14px Montserrat,Arial,sans-serif;cursor:pointer}"
    + "#pc .ft{display:flex;justify-content:space-between;align-items:center;border-top:1px solid #DADAD7;margin-top:12px;padding-top:8px;font-size:12px;color:#686868}#pc .ft button{background:none;border:0;text-decoration:underline;font:inherit;color:#686868;cursor:pointer;padding:0}"
    + "#pc .stg{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#686868;margin:0 0 4px}"
    + "@media(max-width:700px){#pc{left:0;right:0;top:0;bottom:auto;width:auto;max-width:none;border:0;border-bottom:3px solid #D40000;box-shadow:0 2px 10px rgba(0,0,0,.3)}#pc .bd{max-height:62vh}"
    + "#pc.min header{display:none}#pc.min .mini{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;height:36px;line-height:20px;background:#111;color:#fff;font-size:13px}"
    + "#pc.min .mini::before{content:'COACH';color:#FF8A80;letter-spacing:.12em;font-size:10.5px;margin-right:8px}"
    + "body{padding-top:36px!important}.topbar{top:36px!important}.mtabs,.wotabs{top:calc(var(--stick,60px) + 36px)!important}}";
  document.head.appendChild(css);
  var pc = document.createElement("section"); pc.id = "pc"; pc.setAttribute("aria-label", "Practice coach");
  pc.innerHTML = '<header><b style="color:#D40000">Practice</b><b>Coach</b><span id="pcStage"></span></header><div class="mini" id="pcMini"></div><div class="bd" id="pcBody"></div>';
  function mount(){ if(!document.body) return setTimeout(mount, 50); document.body.appendChild(pc);
    $("header", pc).onclick = $("#pcMini").onclick = function(){ st.open = !st.open; keep(); draw(true); }; draw(true); setInterval(draw, 900); }

  var last = "";
  function draw(force){
    var loggedIn = $("#app") && !$("#app").classList.contains("hidden");
    try{ var gv = Number(localStorage.getItem("citeap-gv") || 0); if(gv && gv !== st.gvAt){ st.gvAt = gv; st.gv = true; var w0 = car(); if(w0 && st.notes && jobs(w0) >= 2) st.sent2 = true; keep(); } }catch(e){}
    var h = "", stage = "", mini = "", warn = "";
    if(!loggedIn){ stage = "Log in"; mini = "Log in: tony or kevin, password: practice"; h = '<p class="now">Log in to start</p><p class="say">Username: your first name (<b>tony</b> or <b>kevin</b>)<br>Password: <b>practice</b></p><p>This is the real portal with made-up customers. Do everything the way you would at the front desk.</p>'; }
    else {
      var w = car(), c = w ? custOf(w) : {};
      if(w && !st.wo){ st.wo = w.id; keep(); }
      if(w){
        var a = approved(w), moved = ["in_progress", "waiting_parts", "qc", "completed"].indexOf(w.status) >= 0;
        if(!a && moved) warn = "early";
        var l0 = (w.labor || []).filter(function(x){ return x && x[0]; })[0]; if(!warn && l0 && Number(l0[1]) > 0 && Number(l0[1]) !== 1.8 && !a) warn = "hours";
        if(!warn && st.done && paid(w) < total(w) - 0.05 && (w.status === "picked_up" || (w.extra || {}).pickup)) warn = "short";
        if(warn && !st.miss[warn]){ st.miss[warn] = 1; keep(); }
      }
      var si = -1, ci = -1, lists = STAGES.map(function(s){ return s.checks(w, c); });
      for(var i = 0; i < lists.length && si < 0; i++) for(var k = 0; k < lists[i].length; k++) if(!lists[i][k][1]){ si = i; ci = k; break; }
      if(si < 0){
        var n = Object.keys(st.miss).length; stage = "Finished"; mini = "Finished. Tap to see how you did.";
        h = '<p class="now">' + (n ? "You finished the car." : "Clean run. You are ready for the front desk.") + "</p>"
          + (n ? "<p>Review before your first shift:</p><ol>" + Object.keys(st.miss).map(function(m){ return '<li class="cur"><i>!</i><span>' + esc(WHY[m]) + "</span></li>"; }).join("") + "</ol>" : "<p>Approval before work, an updated estimate when the price went up, Google Voice for every text, and full payment before pickup.</p>");
      } else {
        stage = (si + 1) + " of " + STAGES.length;
        var cur = lists[si][ci], sim = cur[2] && SIM[cur[2].slice(4)]; mini = sim ? "Tap here: " + sim.label : cur[0];
        if(si === 0) h += '<p class="say">Maria Lopez pulls up in a 2018 Honda Accord. \u201cIt grinds when I brake. Started last week.\u201d She found the shop on Google and is fine with texts.</p>';
        if(si === 1) h += '<p class="say">The technician looks: front pads and rotors. Labor guide: 1.8 hours. Pads $89, rotors $210 for the pair.</p>';
        if(si === 4 && ci <= 1) h += '<p class="say">Tech notes show us what else the car needs. Read them, then tell the customer so they can decide.</p>';
        if(si === 5 && ci === 2) h += '<p class="say">Maria pays with a credit card. On a phone, choose Charge card with Square, then Credit. On a computer, record it as cash for this practice.</p>';
        if(warn) h += '<p class="warn">' + esc(WHY[warn]) + "</p>";
        h += '<p class="stg">' + esc(STAGES[si].t) + "</p><ol>" + lists[si].map(function(x, k){ return '<li class="' + (x[1] ? "ok" : k === ci ? "cur" : "") + '"><i>' + (x[1] ? "\u2713" : "") + "</i><span>" + esc(x[0]) + "</span></li>"; }).join("") + "</ol>";
        if(sim) h += '<button class="sim" type="button" data-sim="' + cur[2].slice(4) + '">' + esc(sim.label) + "</button>";
      }
      h += '<div class="ft"><span>' + Object.keys(st.miss).length + ' corrections</span><button type="button" id="pcReset">Start over</button></div>';
    }
    pc.classList.toggle("min", !st.open);
    var head = stage + (st.open ? "  \u2212" : "  +");
    if(warn && !st.open) mini = WHY[warn];
    if(!force && h + head + mini === last) return; last = h + head + mini;
    $("#pcStage").textContent = head; $("#pcBody").innerHTML = h; $("#pcMini").textContent = mini; pc.classList.toggle("alert", !!warn);
    var b = $("[data-sim]", pc); if(b) b.onclick = function(){ var w2 = car(); if(!w2) return; b.disabled = true; act(function(){ SIM[b.dataset.sim].run(w2); }); };
    var rs = $("#pcReset"); if(rs) rs.onclick = function(){ window.__practiceNote("Start over?", "This clears the practice car and puts the sample data back.", "Start over", function(){ window.__citeaDemoReset(); }); };
  }
  mount();
})();
