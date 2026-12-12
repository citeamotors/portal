/* Citea Motors website: menu, the hero update, and forms that land in the team portal. */
(function(){
  var SB = "https://asobgojrhatjpazgwnjp.supabase.co", KEY = "sb_publishable_riv9JqsHGiE6u1ScP2TXfQ_atLGKvX9";
  var H = {apikey: KEY, Authorization: "Bearer " + KEY};
  var $ = function(s, r){ return (r || document).querySelector(s); }, $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); };

  // menu
  var mb = $(".menu"), nav = $(".top nav");
  if (mb) mb.onclick = function(){ var o = nav.classList.toggle("open"); mb.setAttribute("aria-expanded", o); };
  var here = location.pathname.split("/").pop() || "index.html";
  $$(".top nav a").forEach(function(a){ if (a.getAttribute("href") === here) a.setAttribute("aria-current", "page"); });
  $$("[data-year]").forEach(function(e){ e.textContent = new Date().getFullYear(); });

  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // hero: the inspection update arrives; the visitor can approve or decline it, the way customers do
  var up = $(".update");
  if (up){
    var show = function(){ up.classList.add("in"); };
    if (document.readyState === "complete") show(); else window.addEventListener("load", show);
    var st = $(".u-status b", up), after = $(".u-after", up), btns = $$(".u-act button", up);
    var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
    btns.forEach(function(bn){ bn.setAttribute("aria-pressed", "false"); bn.onclick = function(){
      var yes = bn.dataset.act === "yes";
      btns.forEach(function(x){ x.setAttribute("aria-pressed", x === bn); x.innerHTML = x.dataset.act === "yes" ? "Approve" : "Not now"; });
      if (yes) bn.innerHTML = CHECK + "Approved";
      up.classList.toggle("yes", yes); up.classList.toggle("no", !yes);
      st.textContent = yes ? "APPROVED · WORK STARTS TODAY" : "SAVED FOR LATER · NO CHARGE";
      after.hidden = false;
    }; });
  }

  // how it works: a line walks the five steps in order, once, when they come into view
  var steps = $(".steps");
  if (steps){
    var lis = $$("li", steps);
    var light = function(){ lis.forEach(function(li){ li.classList.add("lit"); }); steps.style.setProperty("--p", 1); };
    if (still || !("IntersectionObserver" in window) || innerWidth <= 1000){ light(); }
    else {
      steps.style.setProperty("--p", 0);
      var io = new IntersectionObserver(function(es){ if (!es[0].isIntersecting) return; io.disconnect();
        requestAnimationFrame(function(){ steps.style.setProperty("--p", 1); });
        lis.forEach(function(li, k){ setTimeout(function(){ li.classList.add("lit"); }, 150 + k * 380); });
      }, {threshold: .45});
      io.observe(steps);
    }
  }

  // pickup vs drop-off: show the address field only for pickup
  $$("input[name=handoff]").forEach(function(r){
    var box = $("#pickupAddress");
    var sync = function(){ var p = $("input[name=handoff]:checked"); if (box) box.hidden = !(p && p.value === "Pickup from my home or work"); };
    r.addEventListener("change", sync); sync();
  });

  // forms -> team portal (Leads)
  var CONSENT = '<p class="consent">By sending, you agree that Citea Motors may call or text you at the number you give about this request. Message and data rates may apply. We never sell your information.</p>';
  $$("[data-consent]").forEach(function(e){ e.outerHTML = CONSENT; });
  $$("form[data-kind]").forEach(function(f){
    if (!$(".hp", f)) f.insertAdjacentHTML("afterbegin", '<div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>');
    f.onsubmit = function(e){
      e.preventDefault();
      var fd = new FormData(f), data = {}, btn = $("button[type=submit]", f), er = $(".err", f), label = btn.textContent;
      fd.forEach(function(v, k){ if (["name", "phone", "email", "message", "website"].indexOf(k) < 0 && String(v).trim()){ data[k] = data[k] ? data[k] + ", " + v : v; } });
      data.page = here;
      var phone = String(fd.get("phone") || ""), email = String(fd.get("email") || "");
      var say = function(t){ if (!er){ er = document.createElement("p"); er.className = "err"; er.setAttribute("role", "alert"); btn.before(er); } er.textContent = t; };
      if (String(fd.get("name") || "").trim().length < 2) return say("Please add your name.");
      if (phone.replace(/\D/g, "").length < 10 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say("Please add a phone number or email so we can reach you.");
      btn.disabled = true; btn.textContent = "Sending…";
      fetch(SB + "/rest/v1/rpc/submit_lead", {method: "POST", headers: Object.assign({"Content-Type": "application/json"}, H), body: JSON.stringify({p_kind: f.dataset.kind, p_name: fd.get("name") || "", p_phone: phone, p_email: email, p_message: fd.get("message") || "", p_data: data, p_listing: null, p_hp: fd.get("website") || ""})})
        .then(function(r){ return r.json(); }).then(function(r){
          if (!r || !r.ok) throw new Error(r && r.error);
          var first = esc(String(fd.get("name")).trim().split(" ")[0]);
          f.outerHTML = '<div class="ok" role="status">Thanks, ' + first + '. We have your request and will text you to confirm. Need us now? Call <a href="tel:+17029072107">(702) 907-2107</a>.</div>';
        }).catch(function(err){
          btn.disabled = false; btn.textContent = label;
          say(err && err.message === "too_many" ? "We already have your request. We'll be in touch soon." : "That didn't go through. Please try again or call (702) 907-2107.");
        });
    };
  });
})();
