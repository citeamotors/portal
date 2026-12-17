/* Demo portal traffic: who opens the demo, which login they try (manager, tech, body tech), which screens
   they look at, for how long, and what they click. Same rules as the website tracker: a random id per
   browser, no names, no IP addresses. Off for team members signed in to the real portal on this browser,
   for robots and for browsers that ask not to be tracked. Loaded before demo-mock.js so it keeps the real
   fetch (the demo answers every other database call itself). Pages are saved as "demo:<screen>", which keeps
   them apart from citeamotors.com in the portal's Website traffic page. */
(function(){
  var SB = "https://asobgojrhatjpazgwnjp.supabase.co", KEY = "sb_publishable_riv9JqsHGiE6u1ScP2TXfQ_atLGKvX9";
  var send = window.fetch.bind(window);
  var ls = function(k, v){ try{ if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); }catch(e){ return null; } };
  var rid = function(){ var s = ""; while (s.length < 16) s += Math.random().toString(36).slice(2); return s.slice(0, 16); };
  try{
    if (window.top !== window || navigator.webdriver) return;
    if (/bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit/i.test(navigator.userAgent)) return;
    if (navigator.globalPrivacyControl || navigator.doNotTrack === "1" || ls("citea-staff") === "1") return;
  }catch(e){ return; }
  var isNew = false, vid = ls("citea-vid");
  if (!vid || !/^[a-z0-9]{8,40}$/.test(vid)){ vid = rid(); ls("citea-vid", vid); isNew = true; }
  var now = Date.now(), ses = null; try{ ses = JSON.parse(ls("citea-demo-sid") || "null"); }catch(e){}
  var fresh = !ses || !ses.id || now - (ses.t || 0) > 30 * 60000;
  if (fresh) ses = {id: rid(), t: now};
  var touch = function(){ ses.t = Date.now(); ls("citea-demo-sid", JSON.stringify(ses)); }; touch();
  var ua = navigator.userAgent, w = Math.min(screen.width, screen.height);
  var device = /iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (/Android/.test(ua) && !/Mobi/.test(ua)) ? "tablet" : (/Mobi|iPhone|Android/.test(ua) || w < 500) ? "phone" : "computer";
  var src = null;
  if (fresh){
    var q = location.search.match(/[?&]utm_source=([^&#]+)/), ref = "";
    try{ ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; }catch(e){}
    if (q){ try{ src = decodeURIComponent(q[1]); }catch(e){ src = q[1]; } src = src.replace(/\+/g, " ").slice(0, 60); }
    else src = ref && ref !== location.hostname ? ref : "Direct";
  }
  // the screen they're on: the login page, or the name of the menu item that's selected
  var screenName = function(){
    var app = document.getElementById("app"), login = document.getElementById("login");
    var signedIn = app && !app.hidden && getComputedStyle(app).display !== "none" && !(login && login.offsetParent);
    if (!signedIn) return "demo:Sign in";
    var on = document.querySelector(".nav button.on");
    var t = on ? on.textContent.replace(/\d+/g, "").replace(/\s+/g, " ").trim() : (location.hash || "#home").slice(1);
    return ("demo:" + (t || "Home")).slice(0, 120);
  };
  var queue = [], page = null;
  var add = function(e){ e.vid = vid; e.sid = ses.id; e.page = e.page || page || "demo:Sign in"; queue.push(e); if (queue.length >= 30) flush(); };
  var flush = function(){
    if (!queue.length) return; var batch = queue.splice(0, 40); touch();
    try{ send(SB + "/rest/v1/rpc/site_track", {method: "POST", keepalive: true, headers: {"Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + KEY}, body: JSON.stringify({p_events: batch})}).catch(function(){}); }catch(e){}
  };
  // time on each screen: only while it's on screen
  var shown = 0, acc = 0;
  var tally = function(){ if (shown){ acc += Date.now() - shown; shown = document.visibilityState === "visible" ? Date.now() : 0; } if (acc >= 1000 && page) add({kind: "time", ms: Math.min(acc, 1800000)}); acc = 0; };
  var first = true;
  var check = function(){
    var p = screenName(); if (p === page) return;
    tally(); page = p; shown = document.visibilityState === "visible" ? Date.now() : 0;
    var e = {kind: "view"}; if (first){ e.src = src; e.device = device; e["new"] = isNew && fresh; first = false; } else e.device = device;
    add(e);
  };
  var start = function(){ check(); setInterval(function(){ check(); if (document.visibilityState === "visible"){ tally(); flush(); } }, 30000); setTimeout(flush, 1500); };
  addEventListener("hashchange", function(){ setTimeout(check, 400); });
  document.readyState === "loading" ? addEventListener("DOMContentLoaded", function(){ setTimeout(start, 800); }) : setTimeout(start, 800);
  document.addEventListener("visibilitychange", function(){ if (document.visibilityState === "visible"){ shown = Date.now(); touch(); } else { tally(); shown = 0; flush(); } });
  addEventListener("pagehide", function(){ tally(); flush(); });
  // which demo login they use
  document.addEventListener("submit", function(ev){
    var f = ev.target; if (!f || f.id !== "loginForm") return;
    var u = ((document.getElementById("loginUser") || {}).value || "").trim().toLowerCase();
    var who = u === "demo.manager" ? "Manager" : u === "demo.tech" ? "Tech" : u === "sam" ? "Body tech" : "Other login";
    add({kind: "click", label: "Demo login: " + who, target: ""}); flush();
    setTimeout(check, 1500); setTimeout(check, 4000);
  }, true);
  // clicks on buttons and links, and screen changes that follow them
  document.addEventListener("click", function(ev){
    var el = ev.target && ev.target.closest && ev.target.closest("a,button,summary,[data-track]"); if (!el) return;
    var label = (el.getAttribute("data-track") || el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!label || el.type === "submit" && el.closest("#loginForm")) return;
    add({kind: "click", label: label, target: ""});
    setTimeout(check, 500);
  }, true);
})();
