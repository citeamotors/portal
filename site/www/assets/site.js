/* Website traffic for the team portal: pages viewed, time on each page, clicks, where visitors
   came from and phone or computer. A random id per browser; no names, no IP addresses, nothing
   shared with anyone. Off for the team (signed in to the portal on this browser), for robots,
   inside the portal's editor, and for browsers that ask not to be tracked. */
(function(){
  var SB = "https://asobgojrhatjpazgwnjp.supabase.co", KEY = "sb_publishable_riv9JqsHGiE6u1ScP2TXfQ_atLGKvX9";
  var ls = function(k, v){ try{ if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); }catch(e){ return null; } };
  var rid = function(){ var s = ""; while (s.length < 16) s += Math.random().toString(36).slice(2); return s.slice(0, 16); };
  try{
    if (window.top !== window || /[?&]edit=1/.test(location.search) || navigator.webdriver) return;
    if (/bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit/i.test(navigator.userAgent)) return;
    if (navigator.globalPrivacyControl || navigator.doNotTrack === "1" || ls("citea-staff") === "1") return;
  }catch(e){ return; }
  var isNew = false, vid = ls("citea-vid");
  if (!vid || !/^[a-z0-9]{8,40}$/.test(vid)){ vid = rid(); ls("citea-vid", vid); isNew = true; }
  window.citeaVisitor = vid;
  var now = Date.now(), ses = null; try{ ses = JSON.parse(ls("citea-sid") || "null"); }catch(e){}
  var fresh = !ses || !ses.id || now - (ses.t || 0) > 30 * 60000;
  if (fresh) ses = {id: rid(), t: now};
  var touch = function(){ ses.t = Date.now(); ls("citea-sid", JSON.stringify(ses)); }; touch();
  var page = (location.pathname.split("/").pop() || "index.html").slice(0, 120);
  var ua = navigator.userAgent, w = Math.min(screen.width, screen.height);
  var device = /iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (/Android/.test(ua) && !/Mobi/.test(ua)) ? "tablet" : (/Mobi|iPhone|Android/.test(ua) || w < 500) ? "phone" : "computer";
  var src = null;
  if (fresh){
    var q = location.search.match(/[?&]utm_source=([^&#]+)/);
    var ref = ""; try{ ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; }catch(e){}
    var NAMES = {google: "Google", bing: "Bing", yahoo: "Yahoo", duckduckgo: "DuckDuckGo", yelp: "Yelp", facebook: "Facebook", instagram: "Instagram", "t.co": "X (Twitter)", "x.com": "X (Twitter)", tiktok: "TikTok", youtube: "YouTube", reddit: "Reddit", nextdoor: "Nextdoor", chatgpt: "ChatGPT", openai: "ChatGPT", perplexity: "Perplexity", maps: "Maps", tesla: "Tesla"};
    if (q) { try{ src = decodeURIComponent(q[1]); }catch(e){ src = q[1]; } src = src.replace(/\+/g, " ").slice(0, 60); }
    else if (ref && ref !== location.hostname.replace(/^www\./, "")) src = ref;
    else src = "Direct";
    var low = src.toLowerCase(); for (var k in NAMES) if (low.indexOf(k) >= 0){ src = NAMES[k]; break; }
  }
  var queue = [];
  var add = function(e){ e.vid = vid; e.sid = ses.id; e.page = e.page || page; queue.push(e); if (queue.length >= 30) flush(); };
  var flush = function(){
    if (!queue.length) return; var batch = queue.splice(0, 40); touch();
    try{ fetch(SB + "/rest/v1/rpc/site_track", {method: "POST", keepalive: true, headers: {"Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + KEY}, body: JSON.stringify({p_events: batch})}).catch(function(){}); }catch(e){}
  };
  add({kind: "view", src: src, device: device, "new": isNew && fresh});
  // time on the page: only while it's on screen
  var shown = document.visibilityState === "visible" ? Date.now() : 0, acc = 0;
  var tally = function(){ if (shown){ acc += Date.now() - shown; shown = document.visibilityState === "visible" ? Date.now() : 0; } if (acc >= 1000){ add({kind: "time", ms: Math.min(acc, 1800000)}); } acc = 0; };
  document.addEventListener("visibilitychange", function(){ if (document.visibilityState === "visible"){ shown = Date.now(); touch(); } else { tally(); shown = 0; flush(); } });
  addEventListener("pagehide", function(){ tally(); flush(); });
  setInterval(function(){ if (document.visibilityState === "visible"){ tally(); flush(); } }, 30000);
  setTimeout(flush, 1500);
  // clicks on links and buttons
  document.addEventListener("click", function(ev){
    var el = ev.target && ev.target.closest && ev.target.closest("a,button,summary,[data-track]"); if (!el) return;
    var href = el.getAttribute("href") || "", label = el.getAttribute("data-track") || el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || "";
    label = label.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!label){ var im = el.querySelector("img[alt]"); if (im) label = ("Photo: " + im.alt).slice(0, 80); }
    if (/^tel:/.test(href)) label = label && !/^\+?\d/.test(label) ? label + " (call)" : "Call the shop";
    else if (/^sms:/.test(href)) label = label ? label + " (text)" : "Text the shop";
    var target = href ? href.replace(location.origin, "").slice(0, 200) : "";
    if (!label && !target) return;
    add({kind: "click", label: label || target, target: target});
    if (href && !/^#/.test(href)) flush();
  }, true);
})();

/* Citea Motors website: menu, the hero update, and forms that land in the team portal. */
(function(){
  var SB = "https://asobgojrhatjpazgwnjp.supabase.co", KEY = "sb_publishable_riv9JqsHGiE6u1ScP2TXfQ_atLGKvX9";
  var H = {apikey: KEY, Authorization: "Bearer " + KEY};
  var $ = function(s, r){ return (r || document).querySelector(s); }, $$ = function(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]; }); };

  // header menu: Service, Tesla and EV, More open panels (hover or click on desktop); the menu button opens the phone sheet
  var top = $(".top"), mb = $(".menu"), sheet = $("#msheet"), nvs = $$(".top button.nv"), timer = 0;
  var here = location.pathname.split("/").pop() || "index.html";
  if (here.indexOf(".") < 0) here += ".html";   // citeamotors.com serves pages without .html
  $$(".top a.nv").forEach(function(a){ if (a.getAttribute("href") === here) a.classList.add("here"); a.addEventListener("mouseenter", function(){ if (hov()){ clearTimeout(timer); openP(null); } }); });
  var hov = function(){ return matchMedia("(hover:hover)").matches; };
  var openP = function(btn){
    nvs.forEach(function(b){ var on = b === btn; b.setAttribute("aria-expanded", on); document.getElementById(b.getAttribute("aria-controls")).hidden = !on; });
    if (top) top.classList.toggle("open", !!btn);
  };
  var closeSheet = function(){ if (sheet && mb){ sheet.hidden = true; mb.setAttribute("aria-expanded", "false"); } };
  // highlight the tab this page belongs to: a tab that shows the page as one of its picture cards wins over one that only lists it
  var owns = function(b, sel){ return $$(sel, document.getElementById(b.getAttribute("aria-controls"))).some(function(a){ return a.getAttribute("href") === here; }); };
  var hereBtn = nvs.filter(function(b){ return owns(b, "a.mg-pic"); })[0] || nvs.filter(function(b){ return owns(b, "a"); })[0];
  if ($$(".top a.nv").some(function(a){ return a.getAttribute("href") === here; })) hereBtn = null;
  if (hereBtn) hereBtn.classList.add("here");
  nvs.forEach(function(b){
    var p = document.getElementById(b.getAttribute("aria-controls"));
    // Service and Tesla and EV go to their landing pages on click; hovering still shows the panel
    b.onclick = function(){ var go = b.getAttribute("data-href"); if (go && hov()){ location.href = go; return; } openP(b.getAttribute("aria-expanded") === "true" ? null : b); };
    b.addEventListener("mouseenter", function(){ if (!hov()) return; clearTimeout(timer); timer = setTimeout(function(){ openP(b); }, 90); });
  });
  if (top){
    var tin = $(".t-in", top);
    tin.addEventListener("mouseleave", function(){ clearTimeout(timer); if (hov()) timer = setTimeout(function(){ openP(null); }, 180); });
    tin.addEventListener("mouseenter", function(){ clearTimeout(timer); });
    [$(".logo", top), $(".hdr-act", top)].forEach(function(el){ el.addEventListener("mouseenter", function(){ if (hov()){ clearTimeout(timer); openP(null); } }); });
    document.addEventListener("click", function(e){ if (!top.contains(e.target)){ openP(null); closeSheet(); top.classList.remove("open"); } });
  }
  document.addEventListener("keydown", function(e){
    if (e.key !== "Escape") return;
    var b = nvs.filter(function(x){ return x.getAttribute("aria-expanded") === "true"; })[0];
    openP(null); if (b) b.focus();
    if (sheet && !sheet.hidden){ closeSheet(); mb.focus(); }
  });
  $$(".top .mega a, .msheet a").forEach(function(a){ a.addEventListener("click", function(){ openP(null); closeSheet(); }); });
  if (top){ var onS = function(){ top.classList.toggle("scrolled", scrollY > 8); }; window.addEventListener("scroll", onS, {passive: true}); onS(); }
  // glass strip: clear behind the logo, fades in before Service, solid through More, fades out before the icons
  var hb = $(".top .hbar");
  if (hb){
    var gl = function(){
      var b = hb.getBoundingClientRect(), lg = $(".logo", hb).getBoundingClientRect(), ac = $(".hdr-act", hb).getBoundingClientRect(), nv = $("nav", hb).getBoundingClientRect();
      var a = lg.right - b.left, d = ac.left - b.left, bb, cc;
      if (nv.width > 0){ bb = nv.left - b.left; cc = nv.right - b.left; } else { bb = a + (d - a) * 0.35; cc = d - (d - a) * 0.35; }
      [["--ga", a + 8], ["--gb", bb], ["--gc", cc], ["--gd", d - 8]].forEach(function(v){ hb.style.setProperty(v[0], Math.round(v[1]) + "px"); });
    };
    gl(); window.addEventListener("resize", gl); if (document.fonts) document.fonts.ready.then(gl);
  }
  if (mb) mb.onclick = function(){ var o = sheet.hidden; sheet.hidden = !o; mb.setAttribute("aria-expanded", o); top.classList.toggle("open", o); };
  $$("[data-year]").forEach(function(e){ e.textContent = new Date().getFullYear(); });

  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // hero: the inspection update arrives; the visitor can approve or decline it, the way customers do
  var up = $(".update");
  if (up){
    var show = function(){ up.classList.add("in"); };
    if (document.readyState === "complete") show(); else window.addEventListener("load", show);
    var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
    // customer portal example: approve or decline each finding, sign, then watch the repair move along (demo only, nothing leaves the page)
    var items = $$(".pt-item", up), totalEl = $("[data-total]", up), pad = $(".pt-pad", up), typed = $(".pt-type", up);
    var submit = $(".pt-submit", up), hint = $(".pt-hint", up), track = $(".pt-track", up), sign = $(".pt-sign", up), steps = track ? $$("li", track) : [];
    var inked = false, locked = false, timer = 0;
    var signed = function(){ return !pad || inked || (typed && typed.value.trim().length >= 3); };
    var refresh = function(){
      var sum = 0, any = false;
      items.forEach(function(it){ if (it.classList.contains("yes")){ sum += +it.dataset.price; any = true; } });
      totalEl.textContent = "$" + sum.toLocaleString("en-US");
      if (locked) return;
      submit.disabled = !(any && signed());
      hint.textContent = !any ? "Approve at least one item to continue." : !signed() ? "Now sign in the box above." : "Ready. Tap Sign and approve.";
    };
    items.forEach(function(it){
      var bs = $$(".pt-act button", it);
      bs.forEach(function(bn){ bn.setAttribute("aria-pressed", "false"); bn.onclick = function(){
        if (locked) return;
        var yes = bn.dataset.act === "yes";
        bs.forEach(function(x){ x.setAttribute("aria-pressed", x === bn); x.innerHTML = x.dataset.act === "yes" ? "Approve" : "Decline"; });
        bn.innerHTML = yes ? CHECK + "Approved" : "Declined";
        it.classList.toggle("yes", yes); it.classList.toggle("no", !yes);
        refresh();
      }; });
    });
    if (pad && pad.getContext){
      var pc = pad.getContext("2d"), drawing = false, last = null;
      // size the pad to its box; a resize (phone toolbars hiding while scrolling) keeps what was already signed
      var fit = function(){
        var r = pad.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(r.width * d), h = Math.round(r.height * d);
        if (!w || (w === pad.width && h === pad.height)) return;
        var keep = null;
        if (inked && pad.width){ keep = document.createElement("canvas"); keep.width = pad.width; keep.height = pad.height; keep.getContext("2d").drawImage(pad, 0, 0); }
        pad.width = w; pad.height = h;
        if (keep){ pc.setTransform(1, 0, 0, 1, 0, 0); pc.drawImage(keep, 0, 0, w, h); }
        pc.setTransform(d, 0, 0, d, 0, 0); pc.lineWidth = 2.2; pc.lineCap = "round"; pc.lineJoin = "round"; pc.strokeStyle = "#111111";
      };
      var pt = function(e){ var r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      pad.addEventListener("pointerdown", function(e){ if (locked) return; drawing = true; last = pt(e); pad.setPointerCapture(e.pointerId); pc.beginPath(); pc.arc(last[0], last[1], 1.1, 0, 7); pc.fillStyle = "#111111"; pc.fill(); });
      pad.addEventListener("pointermove", function(e){ if (!drawing) return; var p = pt(e); pc.beginPath(); pc.moveTo(last[0], last[1]); pc.lineTo(p[0], p[1]); pc.stroke(); last = p; if (!inked){ inked = true; refresh(); } });
      var stop = function(){ drawing = false; };
      pad.addEventListener("pointerup", stop); pad.addEventListener("pointercancel", stop);
      fit(); window.addEventListener("resize", function(){ fit(); refresh(); });
      $(".pt-clear", up).onclick = function(){ if (locked) return; pc.clearRect(0, 0, pad.width, pad.height); inked = false; if (typed) typed.value = ""; refresh(); };
    }
    if (typed) typed.addEventListener("input", refresh);
    var stamp = function(li){ var t = document.createElement("time"); t.textContent = new Date().toLocaleTimeString("en-US", {hour: "numeric", minute: "2-digit"}); li.appendChild(t); };
    var advance = function(i){
      steps.forEach(function(li, k){ li.classList.toggle("done", k < i); li.classList.toggle("now", k === i); });
      if (i < steps.length && !$("time", steps[i])) stamp(steps[i]);
      if (i < steps.length - 1) timer = setTimeout(function(){ advance(i + 1); }, 2600);
      else { steps[i].classList.remove("now"); steps[i].classList.add("done"); }
    };
    if (submit) submit.onclick = function(){
      if (submit.disabled) return;
      locked = true; submit.hidden = true; hint.hidden = true; if (sign) sign.hidden = true;
      $$(".pt-act button", up).forEach(function(b){ b.disabled = true; });
      track.hidden = false; advance(0);
    };
    if (track) $(".pt-reset", track).onclick = function(){
      clearTimeout(timer); locked = false;
      items.forEach(function(it){ it.classList.remove("yes", "no"); $$(".pt-act button", it).forEach(function(b){ b.disabled = false; b.setAttribute("aria-pressed", "false"); b.innerHTML = b.dataset.act === "yes" ? "Approve" : "Decline"; }); });
      steps.forEach(function(li){ li.classList.remove("done", "now"); var t = $("time", li); if (t) t.remove(); });
      track.hidden = true; submit.hidden = false; hint.hidden = false; if (sign) sign.hidden = false;
      if (pad) $(".pt-clear", up).onclick(); refresh();
    };
    refresh();
  }

  // home hero: scrolling moves around the car, opens the hood and moves in on the bay.
  // Which car shows is set in the portal's website editor: one car all the time, or the two taking turns
  // every so many hours by the visitor's clock (the Tesla Model X goes first).
  var hs = $(".hero-scroll"), cv = hs && $(".hs-canvas", hs), cx = cv && cv.getContext && cv.getContext("2d");
  if (hs && cx && !still){
    var CARS = [
      { dir: "hero-x", n: 97, w: [1000, 1440, 1920], h: 1080, alt: "A white Tesla Model X in a white studio", kick: "Tesla Model X \u00b7 Under the hood", fit: 0.66, up: 0.8, push: 0, fix: [1,1,1,1,1,1,1,1,1,1,1,1,1.001,1.001,1.001,1.001,1.002,1.002,1.003,1.004,1.005,1.006,1.008,1.009,1.011,1.012,1.015,1.017,1.02,1.023,1.025,1.028,1.031,1.033,1.035,1.038,1.041,1.043,1.047,1.05,1.054,1.058,1.062,1.067,1.071,1.076,1.081,1.088,1.094,1.101,1.106,1.108,1.107,1.103,1.098,1.092,1.087,1.084,1.08,1.077,1.074,1.072,1.068,1.065,1.062,1.057,1.049,1.039,1.029,1.017,1.008,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
      { dir: "hero-sti", n: 95, w: [1000, 1800, 2560], h: 1440, alt: "A white 2006 Subaru WRX STI with gold wheels in a white studio", kick: "EJ257 \u00b7 2.5L turbo flat-four", fit: 0.66, up: 0.8, push: 0, fix: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1.001,1.001,1.001,1,1,1,1.001,1.002,1.006,1.008,1.014,1.017,1.023,1.028,1.033,1.038,1.044,1.05,1.057,1.065,1.073,1.081,1.09,1.098,1.108,1.118,1.129,1.139,1.15,1.157,1.16,1.156,1.15,1.139,1.129,1.119,1.111,1.104,1.098,1.092,1.086,1.078,1.069,1.056,1.042,1.024,1.008,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] }
    ];
    // the saved choice: from the copy of the site's changes kept in this browser, else what the deploy wrote into the page
    var heroCfg = function(){
      var c = null, rows = null;
      try { c = JSON.parse(hs.getAttribute("data-hero") || "null"); } catch(e){}
      try { rows = JSON.parse(localStorage.getItem("citea-edits") || "null"); } catch(e){}
      if (rows && rows.length !== undefined){ c = null; rows.forEach(function(r){ if (r && r.kind === "hero" && r.page === "index.html"){ try { c = JSON.parse(r.html); } catch(e){} } }); }
      return c;
    };
    var pickCar = function(c){
      var m = c && c.m, h = Math.max(1, Math.min(24, parseInt(c && c.h, 10) || 1));
      if (m === "x") return CARS[0];
      if (m === "sti") return CARS[1];
      var d = new Date(), hrs = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 3600000);
      return CARS[Math.floor(hrs / h) % 2];
    };
    var car = pickCar(heroCfg()), N = car.n, stage = $(".hs-stage", hs), media = $(".hs-media", hs), intro = $(".hs-intro", hs), end = $(".hs-end", hs), card = $(".hs-card", hs), bar = $(".hs-prog i", hs);
    var px = Math.min(innerWidth, 2560) * (window.devicePixelRatio || 1), pickSet = function(){ var s = px > car.w[1] ? "d" : px > car.w[0] ? "t" : "m"; return slow ? (s === "d" ? "t" : "m") : s; };
    // a slow or data-saving connection gets the next smaller set of photos
    var slow = (function(){ var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection; return !!(c && (c.saveData || /2g|3g/.test(c.effectiveType || "") || (c.downlink && c.downlink < 1.5))); })();
    var set = pickSet();
    // Loading. The motion must never wait on a photo that has not arrived:
    //  1. a tiny sheet holding every frame comes first (the page asks for it before this script has even arrived),
    //     then a clearer sheet, so any scroll position can be shown at once (soft);
    //  2. the sharp frames follow a few at a time, the ones around the visitor's scroll position first,
    //     then the rest spread evenly over the whole motion; a frame that fails is asked for again.
    var imgs = [], ready = [], asked = [], tries = [], order = [], active = 0, gen = 0, sheets = [], open = false, MAXC = 6, SCOLS = 10;
    var plan = function(){
      var seen = {}; order = [];
      [0, N - 1].forEach(function(i){ seen[i] = 1; order.push(i); });
      [16, 8, 4, 2, 1].forEach(function(st){ for (var i = 0; i < N; i += st) if (!seen[i]){ seen[i] = 1; order.push(i); } });
    };
    var load = function(i){
      var g = gen, im = new Image(); asked[i] = true; active++; im.decoding = "async";
      var done = function(ok){
        if (g !== gen) return;
        active--;
        if (ok){ ready[i] = true; if (!raf && (i === frame || i === frame + 1)) draw(); }
        else { tries[i] = (tries[i] || 0) + 1; if (tries[i] < 5) setTimeout(function(){ if (g === gen){ asked[i] = false; pump(); } }, 700 * tries[i]); }
        pump();
      };
      im.onload = function(){ if (im.decode) im.decode().then(function(){ done(true); }, function(){ done(true); }); else done(true); };
      im.onerror = function(){ done(false); };
      im.src = "assets/" + car.dir + "/" + set + "/" + (i < 9 ? "0" : "") + (i + 1) + ".webp"; imgs[i] = im;
    };
    var want = function(){ return Math.round(clamp((target - 0.06) / 0.80) * (N - 1)); };
    var pump = function(){
      if (!open) return;   // the small sheet goes first
      while (active < MAXC){
        var c = want(), pick = -1, k, j;
        for (k = 0; k <= 8 && pick < 0; k++){ j = c + k; if (j < N && !asked[j]) pick = j; else if (k && k <= 2 && c - k >= 0 && !asked[c - k]) pick = c - k; }
        if (pick < 0) for (k = 0; k < order.length; k++) if (!asked[order[k]]){ pick = order[k]; break; }
        if (pick < 0) return;
        load(pick);
      }
    };
    var loadSheets = function(){
      var g = gen, early = window.__heroSheet, started = false;
      var got = function(im, w, h){ if (g !== gen) return; sheets.push({im: im, w: w, h: h}); sheets.sort(function(a, b){ return a.w - b.w; }); if (!raf) draw(); };
      var big = function(){
        var im = new Image(), k = 0, get = function(){ im.src = "assets/" + car.dir + "/sheet-m.webp" + (k ? "?r=" + k : ""); };
        var full = function(){ if (g === gen){ MAXC = 6; pump(); } };
        MAXC = 2;   // while the clearer sheet is coming, only the frames at the visitor's position share the line with it
        im.onload = function(){ got(im, 320, 180); full(); };
        im.onerror = function(){ if (g !== gen) return; if (++k < 4) setTimeout(get, 700 * k); else full(); };
        get();
      };
      var next = function(){ if (started || g !== gen) return; started = true; open = true; pump(); big(); };
      var small = early && early.dir === car.dir ? early.im : new Image();
      var ok = function(){ got(small, 160, 90); next(); };
      if (small.complete && small.naturalWidth) ok();
      else { small.onload = ok; small.onerror = next; if (!small.getAttribute("src")) small.src = "assets/" + car.dir + "/sheet-s.webp"; }
      setTimeout(next, 5000);
    };
    var clamp = function(v){ return v < 0 ? 0 : v > 1 ? 1 : v; }, ease = function(v){ return v * v * (3 - 2 * v); };
    var p = 0, target = 0, raf = 0, frame = 0, W = 0, H = 0;
    var dress = function(){
      var st = $(".hs-still", hs), kk = $(".hs-kicker", hs), b = "assets/" + car.dir + "/";
      if (st){ st.srcset = b + "m/01.webp " + car.w[0] + "w, " + b + "t/01.webp " + car.w[1] + "w, " + b + "d/01.webp " + car.w[2] + "w"; st.src = b + "d/01.webp"; st.alt = car.alt; st.width = car.w[2]; st.height = car.h; }
      if (kk){ kk.textContent = car.kick; if (kk.hasAttribute("data-orig")) kk.setAttribute("data-orig", car.kick); }
    };
    if (car.dir !== "hero-x") dress();
    hs.classList.add("anim");
    // a reload would put the visitor back mid-hero before the frames are loaded: always start the motion from the top
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (!location.hash) window.scrollTo(0, 0);
    window.addEventListener("pageshow", function(e){ if (e.persisted && !location.hash){ window.scrollTo(0, 0); onScroll(); } });
    // the website editor previews another choice without a reload
    window.citeaHero = function(c){
      var next = pickCar(c); if (next === car) return;
      gen++; car = next; N = car.n; set = pickSet(); imgs = []; ready = []; asked = []; tries = []; active = 0; sheets = []; open = false; MAXC = 6; frame = 0;
      dress(); plan(); load(0); loadSheets(); onScroll(); draw();
    };
    var size = function(){
      var r = media.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.round(r.width * d); H = Math.round(stage.clientHeight * d);
      if (cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
    };
    // what to draw for frame i: the sharp photo; else that same frame from the small sheet; else the closest sharp photo
    var near = function(i){ for (var k = 0; k < N; k++){ if (ready[i - k]) return imgs[i - k]; if (ready[i + k]) return imgs[i + k]; } return null; };
    var pic = function(i){
      if (ready[i]) return {im: imgs[i]};
      var t = sheets[sheets.length - 1];
      if (t) return {im: t.im, sx: (i % SCOLS) * t.w + 0.5, sy: Math.floor(i / SCOLS) * t.h + 0.5, sw: t.w - 1, sh: t.h - 1};
      var n = near(i); return n ? {im: n} : null;
    };
    var feather = function(x, y, dw, dh, ch, a, top){
      var f = Math.round(Math.min(dw, dh) * 0.06), g;
      cx.globalAlpha = a;
      if (x > -1){ g = cx.createLinearGradient(x, 0, x + f, 0); g.addColorStop(0, "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = g; cx.fillRect(x, y, f, dh); }
      if (x + dw < W + 1){ g = cx.createLinearGradient(x + dw, 0, x + dw - f, 0); g.addColorStop(0, "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = g; cx.fillRect(x + dw - f, y, f, dh); }
      if (y > top + 1){ g = cx.createLinearGradient(0, y, 0, y + f); g.addColorStop(0, "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = g; cx.fillRect(x, y, dw, f); }
      if (y + dh < ch + 1){ g = cx.createLinearGradient(0, y + dh, 0, y + dh - f); g.addColorStop(0, "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); cx.fillStyle = g; cx.fillRect(x, y + dh - f, dw, f); }
    };
    // fix[i]: how much to enlarge frame i so the car never looks smaller than in the frames before it
    // (in the source footage the camera drifts back while the hood rises, which read as a zoom out halfway)
    var paint = function(src, alpha, objY, grow, fi){
      var im = src.im;
      // the canvas is as tall as the screen; only its lower part (the media box) shows, so fit the photo to that part
      var iw = src.sw || im.naturalWidth, ih = src.sh || im.naturalHeight, ch = cv.height, vh = Math.min(ch, media.clientHeight * (cv.width / Math.max(1, media.clientWidth)));
      var portrait = W / vh < 1.25;
      // on phones the bottom action bar covers the last stretch of the screen: keep the car above it
      var mbar = $(".mbar"), lift = mbar && mbar.offsetHeight ? mbar.offsetHeight * (cv.width / Math.max(1, media.clientWidth)) : 0;
      var cover = Math.max(W / iw, vh / ih), s = portrait ? (W / iw) + (Math.max(cover * car.fit, (W / iw) * 1.2) - W / iw) * grow : vh / ih + (cover - vh / ih) * grow;
      var dw = iw * s, dh = ih * s;
      var x = (W - dw) / 2, y = portrait ? ch - vh + (vh - dh - lift * (1 - grow)) * (1 - car.up * grow) : ch - vh + (vh - dh) * objY;
      if (portrait){
        // phones: start with the car centred in the open space between the headline and the action bar
        var k = cv.width / Math.max(1, media.clientWidth), top_ = intro.offsetTop + intro.offsetHeight;
        var bot = stage.clientHeight - (mbar && mbar.offsetHeight ? mbar.offsetHeight : 0);
        var y0 = Math.max(ch - vh, ((top_ + bot) / 2) * k - dh / 2);
        y = y0 + (y - y0) * grow;
      }
      var k = car.fix && car.fix[fi] || 1;
      if (k !== 1){ var ax = x + dw * 0.5, ay = y + dh * 0.62; dw *= k; dh *= k; x = ax - (ax - x) * k; y = ay - (ay - y) * k; }
      cx.globalAlpha = alpha;
      if (src.sw) cx.drawImage(im, src.sx, src.sy, src.sw, src.sh, x, y, dw, dh); else cx.drawImage(im, x, y, dw, dh);
      if (portrait || dw < W - 1) feather(x, y, dw, dh, ch, alpha, ch - vh);
    };
    var draw = function(){
      var fx = clamp((p - 0.06) / 0.80) * (N - 1), f0 = Math.floor(fx), mix = fx - f0;
      frame = f0;
      var grow = ease(clamp((p - 0.10) / 0.45)), zoom = 1 + (stage.clientWidth / stage.clientHeight >= 1.25 ? 0.14 : car.push) * ease(clamp((p - 0.80) / 0.20)), objY = 0.30 + 0.20 * grow;
      var intro_ = clamp(p / 0.10), end_ = clamp((p - 0.86) / 0.08);
      var wide = stage.clientWidth / stage.clientHeight >= 1.25;
      media.style.setProperty("--hs-h", ((wide ? 70 : 62) + (wide ? 30 : 38) * grow).toFixed(2) + "%");
      media.style.setProperty("--hs-m", ((wide ? 8 : 18) * (1 - grow)).toFixed(1) + "%");
      intro.style.opacity = (1 - intro_).toFixed(3); intro.style.transform = "translateY(" + Math.round(-40 * intro_) + "px)"; intro.style.visibility = intro_ >= 1 ? "hidden" : "visible";
      if (card){ card.style.opacity = (1 - intro_).toFixed(3); card.style.visibility = intro_ >= 1 ? "hidden" : "visible"; }
      end.style.opacity = end_.toFixed(3); end.style.transform = "translateY(" + Math.round(24 * (1 - end_)) + "px)"; end.style.visibility = end_ <= 0 ? "hidden" : "visible";
      bar.style.width = (p * 100).toFixed(1) + "%";
      size();
      var a = pic(f0), b = mix > 0.001 && f0 + 1 < N ? pic(f0 + 1) : null;
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.clearRect(0, 0, W, cv.height);
      if (!a) return;
      cx.fillStyle = "#FFFFFF"; cx.fillRect(0, 0, W, cv.height);
      if (zoom > 1){ cx.translate(W / 2, cv.height * 0.55); cx.scale(zoom, zoom); cx.translate(-W / 2, -cv.height * 0.55); }
      paint(a, 1, objY, grow, f0);
      if (b && !a.sw === !b.sw) paint(b, mix, objY, grow, f0 + 1);   // blend to the next frame only when both are sharp or both are from the sheet
      cx.globalAlpha = 1;
    };
    var tick = function(){ var d = target - p; if (Math.abs(d) < 0.0005){ p = target; raf = 0; draw(); return; } p += d * 0.16; draw(); raf = requestAnimationFrame(tick); };
    var onScroll = function(){ var r = hs.getBoundingClientRect(), max = hs.offsetHeight - innerHeight; target = clamp(-r.top / (max > 1 ? max : 1)); pump(); if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener("scroll", onScroll, {passive: true});
    window.addEventListener("resize", function(){ onScroll(); draw(); });
    onScroll(); p = target; draw();
    plan(); load(0); loadSheets();   // start loading once everything above exists
  }

  // What's in the shop: cars that were worked on and picked up (month, car, kind of work; never the owner)
  var sr = $(".shop-rows");
  if (sr){
    var MON = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    var mname = function(m){ var p = m.split("-"); return MON[+p[1] - 1] + " " + p[0]; };
    // live from the shop's records (only month, car and kind of work); the saved list is the fallback
    var live = fetch(SB + "/rest/v1/rpc/public_shop_log", {method: "POST", headers: {apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json"}, body: "{}"})
      .then(function(r){ if (!r.ok) throw 0; return r.json(); })
      .then(function(rows){ if (!rows || !rows.length) throw 0; return {cars: rows.map(function(x){ return [x.month, x.year || "", x.make, x.model || "", x.jobs || []]; })}; });
    Promise.race([live, new Promise(function(_, no){ setTimeout(no, 4000); })])
      .catch(function(){ return fetch("assets/shop.json", {cache: "no-cache"}).then(function(r){ return r.json(); }); }).then(function(d){
      var cars = d.cars, mk = "All", job = "All", pg = 1, PER = 15;
      cars.forEach(function(c, i){ c.n = cars.length - i; });
      var count = {}; cars.forEach(function(c){ count[c[2]] = (count[c[2]] || 0) + 1; });
      var makes = Object.keys(count).sort(function(a, b){ return count[b] - count[a] || a.localeCompare(b); });
      var jobsC = {}; cars.forEach(function(c){ c[4].forEach(function(x){ jobsC[x] = (jobsC[x] || 0) + 1; }); });
      var jobs = Object.keys(jobsC).sort(function(a, b){ return jobsC[b] - jobsC[a]; });
      var countUp = function(el, n){
        if (!el) return;
        if (still){ el.textContent = n; return; }
        var t0 = null, step = function(t){ t0 = t0 || t; var k = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      };
      countUp($("[data-stat=cars]"), cars.length);
      countUp($("[data-stat=makes]"), makes.length);
      var WORK = {
        "Diagnostics": "Testing to find the cause of a problem before any repair is recommended.",
        "Maintenance": "Routine maintenance, such as an oil change, fluids, filters or spark plugs.",
        "Cooling": "Cooling system repairs, such as the radiator, water pump, thermostat or hoses.",
        "Electrical": "Electrical repairs, such as wiring, sensors, switches or control modules.",
        "Suspension and alignment": "Suspension or steering repairs, such as shocks, struts, control arms or links, and wheel alignment.",
        "Engine": "Engine repairs, such as oil leaks, misfires, gaskets or timing components.",
        "A/C": "Air conditioning repairs, such as leaks, the compressor or a refrigerant recharge.",
        "Drivetrain": "Repairs to the parts that deliver power to the wheels, such as the transmission, axles or differential.",
        "Brakes": "Brake repairs, such as pads, rotors, calipers or brake fluid.",
        "12V battery": "Testing and replacing the 12V battery.",
        "General service": "General repairs and service that don't fall under another category.",
        "Tires and wheels": "Tire and wheel work, such as new tires, rotation, balancing or flat repair.",
        "EV drivetrain": "Repairs to an electric vehicle's drive unit, motor or high-voltage system.",
        "Body": "Body repairs, such as panels, bumpers, trim or glass."
      };
      var dlg = $(".shop-glass");
      var openCar = function(c){
        if (!dlg) return;
        $(".sg-meta", dlg).textContent = "No. " + c.n + " · " + mname(c[0]);
        $(".sg-h", dlg).textContent = (c[1] ? c[1] + " " : "") + c[2] + " " + c[3];
        $(".sg-work", dlg).innerHTML = c[4].map(function(x, i){ return '<li style="--i:' + i + '"><b>' + esc(x) + '</b><span>' + esc(WORK[x] || "Service and repair by our technicians.") + '</span></li>'; }).join("");
        if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
      };
      if (dlg){
        var shut = function(){ if (dlg.open){ dlg.classList.add("out"); setTimeout(function(){ dlg.classList.remove("out"); dlg.close ? dlg.close() : dlg.removeAttribute("open"); }, still ? 0 : 220); } };
        $(".sg-x", dlg).onclick = shut;
        dlg.addEventListener("click", function(e){ if (e.target === dlg) shut(); });
        dlg.addEventListener("cancel", function(e){ e.preventDefault(); shut(); });
      }
      var shown = [];
      sr.addEventListener("click", function(e){ var r = e.target.closest(".shop-row"); if (r) openCar(shown[+r.getAttribute("data-k")]); });
      sr.addEventListener("keydown", function(e){ var r = e.target.closest(".shop-row"); if (r && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); openCar(shown[+r.getAttribute("data-k")]); } });
      $("[data-stat=since]").textContent = mname(cars[cars.length - 1][0]);
      var chips = function(box, list, cur, set){
        box.innerHTML = ["All"].concat(list).map(function(x){ return '<button type="button" class="chip" aria-pressed="' + (x === cur) + '">' + esc(x) + '</button>'; }).join("");
        $$(".chip", box).forEach(function(b){ b.onclick = function(){ set(b.textContent); }; });
      };
      var render = function(){
        chips($(".shop-filters"), makes.filter(function(x){ return count[x] > 1; }), mk, function(v){ mk = v; pg = 1; render(); });
        chips($(".shop-jobs"), jobs, job, function(v){ job = v; pg = 1; render(); });
        var list = cars.filter(function(c){ return (mk === "All" || c[2] === mk) && (job === "All" || c[4].indexOf(job) > -1); });
        $(".shop-count").textContent = list.length + (list.length === 1 ? " vehicle" : " vehicles");
        var last = Math.max(1, Math.ceil(list.length / PER)); if (pg > last) pg = last;
        var from = (pg - 1) * PER, part = list.slice(from, from + PER);
        var html = "", cur = "", i = 0; shown = part;
        part.forEach(function(c, k){
          if (c[0] !== cur){ cur = c[0]; html += '<h2 class="shop-month" style="--i:' + (i++) + '">' + mname(cur) + '</h2>'; }
          html += '<div class="shop-row" role="button" tabindex="0" data-k="' + k + '" aria-label="See the work on the ' + esc((c[1] || "") + " " + c[2] + " " + c[3]) + '" style="--i:' + (i++) + '"><span class="shop-n">No. ' + c.n + '</span><b><span>' + esc(c[1] || "") + '</span>' + esc(c[2] + " " + c[3]) + '</b><ul>' + c[4].map(function(x){ return "<li>" + esc(x) + "</li>"; }).join("") + '</ul></div>';
        });
        sr.innerHTML = html || '<p class="muted">No vehicles match those filters yet.</p>';
        var nav = $(".shop-pager");
        if (nav){
          if (last < 2){ nav.innerHTML = ""; return; }
          var nums = [], add = function(n){ if (nums.indexOf(n) < 0 && n >= 1 && n <= last) nums.push(n); };
          [1, pg - 1, pg, pg + 1, last].forEach(add); nums.sort(function(a, b){ return a - b; });
          var h = '<button type="button" data-pg="' + (pg - 1) + '"' + (pg === 1 ? " disabled" : "") + ' aria-label="Previous page">&larr;</button>', prev = 0;
          nums.forEach(function(n){ if (n - prev > 1) h += '<span class="gap">…</span>'; h += '<button type="button" data-pg="' + n + '"' + (n === pg ? ' aria-current="page"' : "") + '>' + n + '</button>'; prev = n; });
          h += '<button type="button" data-pg="' + (pg + 1) + '"' + (pg === last ? " disabled" : "") + ' aria-label="Next page">&rarr;</button>';
          h += '<span class="pg-of">Showing ' + (from + 1) + "–" + (from + part.length) + " of " + list.length + "</span>";
          nav.innerHTML = h;
          $$("button", nav).forEach(function(b){ b.onclick = function(){
            pg = +b.getAttribute("data-pg"); render();
            var top = $(".shop-count").getBoundingClientRect().top + window.pageYOffset - 110;
            window.scrollTo({top: top, behavior: still ? "auto" : "smooth"});
          }; });
        }
      };
      render();
    }).catch(function(){ sr.innerHTML = '<p class="muted">The list did not load. Please refresh the page.</p>'; });
  }

  // drop-off vs white glove: show the pickup address only for white glove
  $$("input[name=handoff]").forEach(function(r){
    var box = $("#pickupAddress");
    var sync = function(){ var p = $("input[name=handoff]:checked"), on = !!(p && p.value.indexOf("White glove") === 0); if (box){ box.hidden = !on; var i = $("input", box); if (i) i.required = on; } var f = r.closest("form"); if (f) f.classList.toggle("wg-on", on); return on; };
    var sparkle = function(){
      var card = r.closest(".wg-pick"); if (!card || still) return;
      for (var k = 0; k < 14; k++){
        var s = document.createElement("i"), a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70;
        s.className = "spk"; s.setAttribute("aria-hidden", "true");
        s.style.left = (20 + Math.random() * 60) + "%"; s.style.top = (30 + Math.random() * 40) + "%";
        s.style.setProperty("--dx", Math.cos(a) * d + "px"); s.style.setProperty("--dy", Math.sin(a) * d * .7 + "px");
        s.style.setProperty("--sz", (6 + Math.random() * 9) + "px"); s.style.animationDelay = Math.random() * 120 + "ms";
        card.appendChild(s); setTimeout(function(x){ return function(){ x.remove(); }; }(s), 1300);
      }
      card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash");
    };
    r.addEventListener("change", function(){ if (sync() && r.checked) sparkle(); }); sync();
    // links to schedule.html#white-glove arrive with the white glove offering already chosen
    if (r.value.indexOf("White glove") === 0){
      var pick = function(){ if (location.hash !== "#white-glove" || r.checked) return; r.checked = true; setTimeout(function(){ r.dispatchEvent(new Event("change", {bubbles: true})); }, 350); };
      pick(); window.addEventListener("hashchange", function(){ r.checked = false; pick(); });
    }
  });

  // forms -> team portal (Leads)
  var CONSENT = '<p class="consent">By sending, you agree that Citea Motors may call or text you at the number you give about this request. Message and data rates may apply. We never sell your information.</p>';
  $$("[data-consent]").forEach(function(e){ e.outerHTML = CONSENT; });
  var bindForm = function(f){
    if (!$(".hp", f)) f.insertAdjacentHTML("afterbegin", '<div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>');
    f.onsubmit = function(e){
      e.preventDefault();
      var fd = new FormData(f), data = {}, btn = $("button[type=submit]", f), er = $(".err", f), label = btn.textContent;
      fd.forEach(function(v, k){ if (["name", "phone", "email", "message", "website"].indexOf(k) < 0 && String(v).trim()){ data[k] = data[k] ? data[k] + ", " + v : v; } });
      data.page = here;
      if (window.citeaVisitor) data._visitor = window.citeaVisitor;
      var phone = String(fd.get("phone") || ""), email = String(fd.get("email") || "");
      var say = function(t){ if (!er){ er = document.createElement("p"); er.className = "err"; er.setAttribute("role", "alert"); btn.before(er); } er.textContent = t; };
      if (String(fd.get("name") || "").trim().length < 2) return say("Please add your name.");
      if (phone.replace(/\D/g, "").length < 10 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return say($("input[name=email]", f) ? "Please add a phone number or email so we can reach you." : "Please add your mobile number so we can reach you.");
      var ag = $("input[name=agree_terms]", f);
      if (ag && !ag.checked) return say("Please agree to the terms and conditions to continue.");
      btn.disabled = true; btn.textContent = "Sending…";
      // never leave the button on "Sending…": if nothing comes back in 20 seconds, stop and say so
      var ctl = window.AbortController ? new AbortController() : null, slow = setTimeout(function(){ if (ctl) ctl.abort(); }, 20000);
      fetch(SB + "/rest/v1/rpc/submit_lead", {method: "POST", signal: ctl ? ctl.signal : undefined, headers: Object.assign({"Content-Type": "application/json"}, H), body: JSON.stringify({p_kind: f.dataset.kind, p_name: fd.get("name") || "", p_phone: phone, p_email: email, p_message: fd.get("message") || "", p_data: data, p_listing: f.dataset.listing || null, p_hp: fd.get("website") || ""})})
        .then(function(r){ return r.json(); }).then(function(r){
          clearTimeout(slow);
          if (!r || !r.ok) throw new Error(r && r.error);
          var first = esc(String(fd.get("name")).trim().split(" ")[0]);
          f.outerHTML = '<div class="ok" role="status">Thanks, ' + first + '. We have your request and will text you to confirm. Need us now? Call <a href="tel:+17029072107">(702) 907-2107</a>.</div>';
        }).catch(function(err){
          clearTimeout(slow);
          btn.disabled = false; btn.textContent = label;
          say(err && err.message === "too_many" ? "We already have your request. We'll be in touch soon." : "That didn't go through. Please try again or call (702) 907-2107.");
        });
    };
  };
  $$("form[data-kind]").forEach(bindForm);

  // inventory: vehicles for sale, kept in the team portal (Vehicle inventory). The page arrives with the cars
  // already in it; the live list replaces them so a change in the portal shows without waiting for a deploy.
  var ig = $(".inv-grid");
  if (ig){
    var cars = [], make = "", dlg = $(".inv-dlg"), cur = null, pi = 0;
    try { cars = JSON.parse($("#inv-data").textContent) || []; } catch(e){}
    var okUrl = function(u){ return typeof u === "string" && /^https:\/\//.test(u) && !/["<>\s]/.test(u); };
    var photos = function(c){ return (Array.isArray(c.photos) ? c.photos : []).filter(okUrl); };
    var keyOf = function(c){ return (String(c.vin || "").replace(/[^A-Za-z0-9]/g, "").slice(-6) || String(c.id || "").slice(0, 8)).toLowerCase(); };
    var nameOf = function(c){ return [c.year, c.make, c.model].filter(Boolean).join(" "); };
    var num = function(n){ return Number(n).toLocaleString("en-US"); };
    var priceOf = function(c){ return c.price ? "$" + num(c.price) : "Call for price"; };
    var el = function(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    var draw = function(){
      var makes = []; cars.forEach(function(c){ if (c.make && makes.indexOf(c.make) < 0) makes.push(c.make); }); makes.sort();
      if (make && makes.indexOf(make) < 0) make = "";
      var fb = $(".inv-filters"); fb.textContent = "";
      if (makes.length > 1) [""].concat(makes).forEach(function(m){
        var b = el("button", "chip" + (m === make ? " on" : ""), m || "All"); b.type = "button"; b.setAttribute("aria-pressed", m === make);
        b.onclick = function(){ make = m; draw(); }; fb.appendChild(b);
      });
      var list = cars.filter(function(c){ return !make || c.make === make; });
      $(".inv-count").textContent = list.length + " vehicle" + (list.length === 1 ? "" : "s") + " for sale";
      ig.textContent = "";
      if (!list.length){ ig.appendChild(el("p", "muted inv-empty", "Nothing is listed right now. Call or text (702) 907-2107 to ask what is coming in.")); return; }
      list.forEach(function(c, i){
        var a = el("a", "inv-card"), pic = el("span", "inv-pic"), body = el("span", "inv-body"), ph = photos(c)[0];
        a.href = "inventory.html?car=" + encodeURIComponent(keyOf(c)); a.style.setProperty("--i", i);
        if (ph){ var im = el("img"); im.src = ph; im.alt = nameOf(c); im.loading = "lazy"; im.decoding = "async"; im.width = 720; im.height = 540; pic.appendChild(im); }
        else pic.appendChild(el("span", "inv-noph", "Photos coming soon"));
        if (c.status === "pending") pic.appendChild(el("span", "inv-tag", "Sale pending"));
        body.appendChild(el("span", "inv-name", nameOf(c))); body.appendChild(el("span", "inv-trim", c.trim || ""));
        body.appendChild(el("span", "inv-price", priceOf(c)));
        body.appendChild(el("span", "inv-facts", [c.miles ? num(c.miles) + " mi" : "", c.transmission, c.drivetrain].filter(Boolean).join(" · ")));
        a.appendChild(pic); a.appendChild(body);
        a.onclick = function(e){ if (e.metaKey || e.ctrlKey || e.shiftKey || !dlg || !dlg.showModal) return; e.preventDefault(); openCar(c, true); };
        ig.appendChild(a);
      });
    };
    // description from the portal: a line starting with - is a bullet, **text** is bold. Built with text nodes only.
    var rich = function(box, t){
      var ul = null;
      String(t || "").slice(0, 8000).split(/\n+/).forEach(function(line){
        line = line.trim(); if (!line) return;
        var bullet = /^[-•]\s+/.test(line), node;
        if (bullet){ line = line.replace(/^[-•]\s+/, ""); if (!ul){ ul = el("ul"); box.appendChild(ul); } node = el("li"); ul.appendChild(node); }
        else { ul = null; node = el("p"); box.appendChild(node); }
        line.split(/(\*\*[^*]+\*\*)/).forEach(function(part){ if (/^\*\*[^*]+\*\*$/.test(part)) node.appendChild(el("b", "", part.slice(2, -2))); else if (part) node.appendChild(document.createTextNode(part.replace(/\*\*/g, ""))); });
      });
    };
    var showPhoto = function(i){
      var ph = photos(cur), main = $(".inv-main", dlg), im = $("img", main);
      if (!ph.length){ main.hidden = true; $(".inv-thumbs", dlg).hidden = true; return; }
      main.hidden = false; pi = (i + ph.length) % ph.length;
      im.src = ph[pi]; im.alt = nameOf(cur) + ", photo " + (pi + 1) + " of " + ph.length;
      $(".inv-n", dlg).textContent = (pi + 1) + " / " + ph.length;
      $$(".inv-nav", dlg).forEach(function(b){ b.hidden = ph.length < 2; });
      $$(".inv-thumbs button", dlg).forEach(function(b, k){ b.classList.toggle("on", k === pi); b.setAttribute("aria-current", k === pi ? "true" : "false"); });
    };
    var openCar = function(c, push){
      cur = c;
      $(".inv-status", dlg).textContent = c.status === "pending" ? "SALE PENDING" : "FOR SALE";
      $("#invTitle").textContent = nameOf(c); $(".inv-dtrim", dlg).textContent = c.trim || ""; $(".inv-dprice", dlg).textContent = priceOf(c);
      var dl = $(".inv-specs", dlg); dl.textContent = "";
      [["Mileage", c.miles ? num(c.miles) + " mi" : ""], ["Engine", c.engine], ["Transmission", c.transmission], ["Drivetrain", c.drivetrain], ["Exterior", c.ext_color], ["Interior", c.int_color], ["Fuel", c.fuel], ["MPG / range", c.mpg], ["Body", c.body], ["VIN", c.vin, 1], ["Stock #", c.stock, 1]]
        .forEach(function(r){ if (!r[1]) return; var d = el("div"); d.appendChild(el("dt", "", r[0])); d.appendChild(el("dd", r[2] ? "mono" : "", r[1])); dl.appendChild(d); });
      var th = $(".inv-thumbs", dlg), ph = photos(c); th.textContent = ""; th.hidden = ph.length < 2;
      ph.forEach(function(u, k){ var b = el("button"), im = el("img"); b.type = "button"; b.setAttribute("aria-label", "Photo " + (k + 1)); im.src = u; im.alt = ""; im.loading = "lazy"; b.appendChild(im); b.onclick = function(){ showPhoto(k); }; th.appendChild(b); });
      showPhoto(0);
      var ds = $(".inv-desc", dlg); ds.textContent = ""; rich(ds, c.description);
      var ask = $(".inv-ask", dlg); ask.textContent = ""; ask.appendChild($("#inv-form").content.cloneNode(true));
      var f = $("form", ask); f.dataset.listing = c.id || "";
      $("input[name=vehicle]", f).value = [nameOf(c), c.trim, c.vin ? "VIN " + c.vin : ""].filter(Boolean).join(" ");
      $$("[data-consent]", f).forEach(function(e){ e.outerHTML = CONSENT; }); bindForm(f);
      $$(".inv-act a", dlg)[1].href = "sms:+17029072107?&body=" + encodeURIComponent("Hi, I'm interested in the " + nameOf(c) + (c.trim ? " " + c.trim : "") + ".");
      if (!dlg.open) dlg.showModal();
      $(".inv-sheet", dlg).scrollTop = 0;
      if (push) try { history.pushState({car: keyOf(c)}, "", "inventory.html?car=" + encodeURIComponent(keyOf(c))); } catch(e){}
    };
    var fromUrl = function(){
      var k = (/[?&]car=([^&]+)/.exec(location.search) || [])[1], c = k && cars.filter(function(x){ return keyOf(x) === decodeURIComponent(k).toLowerCase(); })[0];
      if (c && dlg && dlg.showModal) openCar(c, false); else if (dlg && dlg.open) dlg.close();
    };
    if (dlg){
      $(".inv-x", dlg).onclick = function(){ dlg.close(); };
      dlg.addEventListener("click", function(e){ if (e.target === dlg) dlg.close(); });
      dlg.addEventListener("close", function(){ if (/[?&]car=/.test(location.search)) try { history.pushState({}, "", "inventory.html"); } catch(e){} });
      $(".inv-nav.prev", dlg).onclick = function(){ showPhoto(pi - 1); }; $(".inv-nav.next", dlg).onclick = function(){ showPhoto(pi + 1); };
      dlg.addEventListener("keydown", function(e){ if (e.target.matches("input,textarea")) return; if (e.key === "ArrowLeft") showPhoto(pi - 1); if (e.key === "ArrowRight") showPhoto(pi + 1); });
      window.addEventListener("popstate", fromUrl);
    }
    draw(); fromUrl();
    var ctl2 = window.AbortController ? new AbortController() : null; setTimeout(function(){ if (ctl2) ctl2.abort(); }, 12000);
    fetch(SB + "/rest/v1/listings?select=id,status,year,make,model,trim,body,price,miles,vin,stock,engine,transmission,drivetrain,ext_color,int_color,fuel,mpg,description,photos,featured,sort,created_at&status=in.(for_sale,pending)&order=sort.asc,created_at.desc", {headers: H, signal: ctl2 ? ctl2.signal : undefined})
      .then(function(r){ if (!r.ok) throw 0; return r.json(); })
      .then(function(rows){
        if (!Array.isArray(rows)) return;
        rows.sort(function(a, b){ return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); });
        var same = JSON.stringify(rows) === JSON.stringify(cars); cars = rows;
        if (!same){ draw(); if (!dlg || !dlg.open) fromUrl(); }
      }).catch(function(){});
  }

  // inspection report: tap a photo to see it full size
  var lb = $(".pt-lb");
  if (lb){
    var lbImg = $("img", lb), lbCap = $(".pt-lbc", lb);
    var lbShut = function(){ if (!lb.open) return; lb.classList.add("out"); setTimeout(function(){ lb.classList.remove("out"); if (lb.close) lb.close(); else lb.open = false; }, still ? 0 : 200); };
    $$(".pt-zoom").forEach(function(b){ b.addEventListener("click", function(){
      var t = $("img", b); lbImg.src = b.getAttribute("data-full"); lbImg.alt = t.alt;
      var it = b.closest(".pt-item"); lbCap.textContent = it ? $(".pt-name", it).textContent : "";
      if (lb.showModal) lb.showModal(); else lb.setAttribute("open", "");
    }); });
    $(".pt-lbx", lb).onclick = lbShut;
    lb.addEventListener("click", function(e){ if (e.target === lb) lbShut(); });
    lb.addEventListener("cancel", function(e){ e.preventDefault(); lbShut(); });
  }

  // motion: sections, cards and steps rise into place as they scroll into view (staggered within a group)
  if (!still && "IntersectionObserver" in window){
    var groups = [".wg-steps > li", ".wg-grid > div", ".caps > div", ".rows > div", ".standard > div", ".shop-stats > div", ".hours", ".wg-cta", ".section .bar", ".section h2", ".section .lead", ".panel", ".map", ".prose > *", ".prose ol > li", ".prose ul > li"];
    var seen = [];
    groups.forEach(function(sel){ $$(sel).forEach(function(el){
      if (seen.indexOf(el) > -1 || el.closest(".hero-scroll") || el.closest(".top") || el.closest(".portal")) return;
      seen.push(el);
      var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      var flow = el.parentElement && el.parentElement.classList.contains("prose");
      el.classList.add("rv"); el.style.setProperty("--rv-d", flow ? "0ms" : Math.min(sib, 6) * (el.closest(".prose") ? 50 : 80) + "ms");
    }); });
    var io = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } }); }, {rootMargin: "0px 0px -8% 0px", threshold: 0.08});
    seen.forEach(function(el){ io.observe(el); });
  }

  // Menu photos: each tile steps to its next car every hour, in order (same for every visitor during that hour)
  document.querySelectorAll(".mg-rot").forEach(function(r){
    var im = r.querySelectorAll("img"), n = im.length; if (n < 2) return;
    var at = function(h){ return ((h % n) + n) % n; };
    var seq = (r.getAttribute("data-seq") || "").split(",").filter(Boolean).map(Number);
    var show = function(){ var h = Math.floor(Date.now() / 3600000), i = seq.length ? seq[((h % seq.length) + seq.length) % seq.length] : at(h); im.forEach(function(x, k){ x.classList.toggle("on", k === i); }); };
    show();
    setTimeout(function(){ show(); setInterval(show, 3600000); }, 3600000 - Date.now() % 3600000 + 500);
  });
})();

/* Changes made in the team portal (Edit website): text, links, photos, photo descriptions,
   hidden sections, added sections, the order of sections, photo sets added to a section and
   the main-page car. Shown right away from Supabase; the deploy also writes them into the pages. */
(function(){
  if (!document.querySelector("[data-e],[data-ei],[data-es]")) return;
  var SB = "https://asobgojrhatjpazgwnjp.supabase.co", KEY = "sb_publishable_riv9JqsHGiE6u1ScP2TXfQ_atLGKvX9";
  var MEDIA = SB + "/storage/v1/object/public/site-media/";
  var page = location.pathname.split("/").pop() || "index.html";
  if (page.indexOf(".") < 0) page += ".html";
  var esc = function(s){ return String(s).replace(/[&<>]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;"}[c]; }); };
  var clean = function(h){
    var t = document.createElement("template"); t.innerHTML = String(h); var out = "";
    (function walk(n){ Array.prototype.forEach.call(n.childNodes, function(c){
      if (c.nodeType === 3) out += esc(c.nodeValue);
      else if (c.nodeType === 1){ var g = c.tagName.toLowerCase();
        if (g === "br") out += "<br>";
        else if (g === "b" || g === "strong" || g === "em"){ out += "<" + g + ">"; walk(c); out += "</" + g + ">"; }
        else walk(c); }
    }); })(t.content);
    return out;
  };
  var okHref = function(v){ return /^(https?:\/\/|tel:|sms:|mailto:|#|[a-z0-9-]+\.html)/i.test(v) && !/["<]/.test(v); };
  var okSrc = function(v){ return (v.indexOf(MEDIA) === 0 || v.indexOf("assets/") === 0) && !/["<]/.test(v); };
  var plain = function(v){ var d = document.createElement("div"); d.innerHTML = clean(v); return d.textContent; };
  var keep = function(el, a, orig){ if (!el.hasAttribute(orig)) el.setAttribute(orig, el.getAttribute(a) || ""); return el.getAttribute(orig); };

  // ---- sections added in the editor, photo sets and section order. Everything is built with
  // text nodes and checked links and photo addresses: saved content never runs as HTML.
  var ORDER_K = "0000000000", main = document.querySelector("main");
  var J = function(v){ try { return JSON.parse(v); } catch(e){ return null; } };
  var str = function(v, n){ return typeof v === "string" ? v.slice(0, n) : ""; };
  var mk = function(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var pic = function(src, alt, cls){ if (typeof src !== "string" || !okSrc(src)) return null; var i = mk("img", cls); i.setAttribute("src", src); i.alt = str(alt, 300); i.loading = "lazy"; i.decoding = "async"; return i; };
  var paras = function(box, t){ str(t, 3000).split(/\n+/).forEach(function(x){ x = x.trim(); if (x) box.appendChild(mk("p", "", x)); }); };
  var btns = function(box, label, href, cls){ label = str(label, 80).trim(); href = str(href, 500).trim(); if (!label || !okHref(href)) return; var w = mk("div", "btns"), a = mk("a", cls || "btn", label); a.setAttribute("href", href); w.appendChild(a); box.appendChild(w); };
  var grid = function(list){ var g = mk("div"), n = 0; (Array.isArray(list) ? list : []).slice(0, 24).forEach(function(ph){ var i = ph && pic(ph.s, ph.a); if (i){ var f = mk("figure"); f.appendChild(i); g.appendChild(f); n++; } }); if (!n) return null; g.className = "eg eg-" + (n > 4 ? 3 : n); return g; };
  var head = function(box, h, p){ h = str(h, 200).trim(); p = str(p, 3000).trim(); if (!h && !p) return; var d = mk("div", "head"); if (h) d.appendChild(mk("h2", "", h)); if (p) paras(d, p); box.appendChild(d); };
  var BG = {paper: " paper", ink: " ink"};
  var block = function(k, d){
    if (!d || typeof d !== "object") return null;
    var s = mk("section"), w = mk("div", "wrap"), bg = BG[d.bg] || "", t = d.t, x, g, f;
    s.setAttribute("data-eb", k);
    if (t === "textphoto"){
      s.className = "section blk blk-split" + bg + (d.flip ? " flip" : "");
      x = mk("div", "blk-txt"); x.appendChild(mk("div", "bar")); if (str(d.h, 200).trim()) x.appendChild(mk("h2", "", str(d.h, 200).trim())); paras(x, d.p); btns(x, d.btn, d.href, bg === " ink" ? "btn light" : "btn"); w.appendChild(x);
      g = pic(d.img, d.alt); if (g){ f = mk("figure", "blk-pic"); f.appendChild(g); w.appendChild(f); } else s.className += " nopic";
    } else if (t === "gallery"){
      s.className = "section blk blk-gal" + bg; head(w, d.h, d.p); g = grid(d.ph); if (g) w.appendChild(g);
    } else if (t === "banner"){
      s.className = "blk blk-banner"; g = pic(d.img, d.alt, "blk-bg"); if (g) s.appendChild(g);
      x = mk("div", "blk-txt"); if (str(d.h, 200).trim()) x.appendChild(mk("h2", "display", str(d.h, 200).trim())); if (str(d.p, 600).trim()) x.appendChild(mk("p", "lead", str(d.p, 600).trim())); btns(x, d.btn, d.href, "btn light"); w.appendChild(x);
    } else if (t === "steps"){
      s.className = "section blk blk-steps" + bg; head(w, d.h, d.p); x = mk("ol", "blk-st");
      (Array.isArray(d.it) ? d.it : []).slice(0, 8).forEach(function(it, i){ if (!it || typeof it !== "object") return; var li = mk("li"); li.appendChild(mk("span", "blk-n", (i < 9 ? "0" : "") + (i + 1))); li.appendChild(mk("h3", "", str(it.h, 120).trim())); paras(li, it.p); x.appendChild(li); });
      w.appendChild(x);
    } else if (t === "cta"){
      s.className = "section ink blk blk-cta"; x = mk("div", "blk-txt"); x.appendChild(mk("div", "bar")); x.appendChild(mk("h2", "display", str(d.h, 200).trim())); if (str(d.p, 600).trim()) x.appendChild(mk("p", "lead", str(d.p, 600).trim())); w.appendChild(x);
      f = mk("div"); btns(f, d.btn, d.href, "btn light"); w.appendChild(f);
    } else if (t === "text"){
      s.className = "section blk blk-text" + bg; head(w, d.h, ""); x = mk("div", "blk-body"); paras(x, d.p); w.appendChild(x);
    } else return null;
    s.appendChild(w); return s;
  };
  var layout = function(rows){
    if (!main) return;
    var secs = function(){ return Array.prototype.filter.call(main.children, function(c){ return c.tagName === "SECTION"; }); };
    var key = function(s){ return s.getAttribute("data-es") || s.getAttribute("data-eb"); };
    Array.prototype.slice.call(main.querySelectorAll("[data-eb],[data-eg]")).forEach(function(n){ n.parentNode.removeChild(n); });
    secs().forEach(function(s, i){ if (!s.hasAttribute("data-pos")) s.setAttribute("data-pos", i); });
    var order = null, gal = {}, blocks = [];
    (rows || []).forEach(function(r){ if (r && r.kind === "gallery" && r.page === "*") gal[r.k] = r.html; });
    (rows || []).forEach(function(r){
      if (!r || r.page !== page) return;
      if (r.kind === "block") blocks.push(r);
      else if (r.kind === "order" && r.k === ORDER_K) order = J(r.html);
      else if (r.kind === "gallery") gal[r.k] = r.html;
    });
    blocks.sort(function(a, b){ return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; }).forEach(function(r){ var s = block(r.k, J(r.html)); if (s) main.appendChild(s); });
    Object.keys(gal).forEach(function(k){
      var s = /^[0-9a-f]{10}$/.test(k) && main.querySelector('section[data-es="' + k + '"]'), g = s && grid(J(gal[k]));
      if (g){ var w = mk("div", "wrap eg-wrap"); w.setAttribute("data-eg", k); w.appendChild(g); s.appendChild(w); }
    });
    var now = secs(), want = now.slice().sort(function(a, b){
      var pa = a.hasAttribute("data-pos") ? +a.getAttribute("data-pos") : 1e6, pb = b.hasAttribute("data-pos") ? +b.getAttribute("data-pos") : 1e6;
      return pa - pb || now.indexOf(a) - now.indexOf(b);
    });
    if (Array.isArray(order)){
      var rank = function(s){ return order.indexOf(key(s)); }, base = want.slice();
      want = base.filter(function(s){ return rank(s) >= 0; }).sort(function(a, b){ return rank(a) - rank(b); }).concat(base.filter(function(s){ return rank(s) < 0; }));
    }
    var hero = want.filter(function(s){ return s.classList.contains("hero-scroll"); })[0];   // the scrolling car always opens the page
    if (hero) want = [hero].concat(want.filter(function(s){ return s !== hero; }));
    if (want.some(function(s, i){ return s !== now[i]; })) want.forEach(function(s){ main.appendChild(s); });
  };
  // rows: [{k, page, kind, html}]; a row for this page wins over one for every page ("*")
  var apply = function(rows){
    var m = {};
    (rows || []).forEach(function(r){ var id = (r.kind || "text") + "|" + r.k;
      if (r.page === page) m[id] = r.html; else if (r.page === "*" && !(id in m)) m[id] = r.html; });
    var get = function(kind, k){ return m[kind + "|" + k]; };
    document.querySelectorAll("[data-e]").forEach(function(el){
      if (!el.hasAttribute("data-orig")) el.setAttribute("data-orig", el.innerHTML);
      var k = el.getAttribute("data-e"), v = get("text", k), h = v == null ? el.getAttribute("data-orig") : clean(v);
      if (el.innerHTML !== h) el.innerHTML = h;
      if (el.tagName === "A"){ var o = keep(el, "href", "data-orighref"), hv = get("href", k), want = hv != null && okHref(hv) ? hv : o;
        if (el.getAttribute("href") !== want) el.setAttribute("href", want); }
    });
    document.querySelectorAll("[data-ei]").forEach(function(el){
      var k = el.getAttribute("data-ei"), o = keep(el, "src", "data-origsrc"), oa = keep(el, "alt", "data-origalt");
      var sv = get("src", k), want = sv != null && okSrc(sv) ? sv : o;
      if (el.getAttribute("src") !== want){ el.removeAttribute("srcset"); el.setAttribute("src", want); }
      var av = get("alt", k), wa = av != null ? plain(av) : oa; if (el.getAttribute("alt") !== wa) el.setAttribute("alt", wa);
    });
    document.querySelectorAll("[data-es]").forEach(function(el){
      if (!el.hasAttribute("data-orighide")) el.setAttribute("data-orighide", el.hidden ? "1" : "0");
      var v = get("hide", el.getAttribute("data-es")); el.hidden = v != null ? v === "1" : el.getAttribute("data-orighide") === "1";
    });
    layout(rows);
  };
  window.citeaClean = clean; window.citeaApply = apply; window.citeaOk = {href: okHref, src: okSrc};
  if (/[?&]edit=1/.test(location.search)) return;   // the portal editor applies its own copy
  try { var c = JSON.parse(localStorage.getItem("citea-edits") || "null"); if (c) apply(c); } catch(e){}
  fetch(SB + "/rest/v1/site_content?select=k,page,kind,html", {headers: {apikey: KEY, Authorization: "Bearer " + KEY}})
    .then(function(r){ return r.ok ? r.json() : null; })
    .then(function(rows){ if (!rows) return; try { localStorage.setItem("citea-edits", JSON.stringify(rows)); } catch(e){} apply(rows);
      // a newly saved main-page car shows on this visit too, as long as the visitor hasn't started scrolling
      if (window.citeaHero && (window.pageYOffset || 0) < 8){ var hc = null; rows.forEach(function(r){ if (r && r.kind === "hero" && r.page === "index.html") hc = J(r.html); }); window.citeaHero(hc); } })
    .catch(function(){});
})();
