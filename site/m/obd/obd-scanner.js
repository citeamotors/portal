/* Citea Motors OBD2 scanner: the screens. Opened from a car in the team portal.
   window.OBDScanner.open({ro:{id,number,label,make,vin}, canSave, save(payload)->Promise, link})
   window.OBDScanner.view(row, {label, who})   shows a saved scan */
(function(){
"use strict";
const BASE=(document.currentScript&&document.currentScript.src||location.href).replace(/[^/]*$/,""), V="?v=2";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let C=null, CODES=null, CAUSES=null, el=null, S=null;
const X={open:new Set(),ans:{},ask:null,ctx:null};   // which codes are opened, and repair helper answers, for the scan on screen
const loadJs=u=>new Promise((res,rej)=>{ const s=document.createElement("script"); s.src=u; s.onload=res; s.onerror=()=>rej(new Error("Couldn't load the scanner. Check the internet connection.")); document.head.appendChild(s); });
async function ready(){ if(!window.OBDCore) await loadJs(BASE+"obd-core.js"+V); C=window.OBDCore; if(!CODES){ try{ const r=await fetch(BASE+"codes.json"+V); CODES=r.ok?await r.json():null; }catch(e){} }
  if(!CAUSES){ try{ const r=await fetch(BASE+"causes.json"+V); CAUSES=r.ok?await r.json():null; }catch(e){} } css(); }
const about=c=>{ const d=CODES&&CODES[c]; if(d) return d.endsWith(" *")?d.slice(0,-2)+". Check the bank or sensor in the repair info.":d; return CODES?"Brand-specific code. Look it up in the repair info for this car.":"Description not loaded."; };

/* ---------- tap a code: common causes, what to check, and the repair helper for this car ---------- */
const plain=c=>CODES&&CODES[c]?CODES[c].replace(/ \*$/,""):"";
function causesFor(code,why){ if(!CAUSES) return null; for(const r of CAUSES.rules) if(new RegExp(r[0]).test(code)) return r;
  const d=(plain(code)+" "+(why||"")).trim(); if(d) for(const w of CAUSES.words) if(new RegExp(w[0],"i").test(d)) return w; return null; }
const canAsk=()=>!!X.ask&&!(S&&S.practice);
function whyHTML(x){ const r=causesFor(x.code,x.why), a=X.ans[x.code+"|"+(x.mod||"")]||{}, li=t=>`<li>${esc(t)}</li>`;
  return `${r?`<h4>Common causes</h4><p class="obd-hint">${plain(x.code)?"":"This code means different things on different brands. These causes go by the fault type. "}${esc(r[1])}. Most likely first.</p><ol>${r[2].map(li).join("")}</ol><h4>What to check</h4><ol>${r[3].map(li).join("")}</ol><p class="obd-hint">These are the usual causes on most cars. Test before replacing parts.</p>`
      :`<p class="obd-hint">${CAUSES?"No built-in causes for this code. It can mean different things on different brands.":"The causes list didn\u2019t load. Check the internet connection."}</p>`}
    ${canAsk()?`<div class="obd-ai">${a.text?`<h4>Repair helper, for this car</h4><p class="obd-ans">${esc(a.text)}</p><p class="obd-hint">Advice only. Confirm specs in service info.</p>`:""}${a.err?`<p class="obd-hint bad" role="alert">${esc(a.err)}</p>`:""}
      ${a.busy?`<div class="obd-busy sm" role="status"><i></i><span>Asking the repair helper\u2026</span></div>`:a.text?"":`<button class="btn ghost sm" type="button" data-askcode>${a.err?"Try again":"Ask the repair helper about this car"}</button><p class="obd-hint">Uses the car and this scan. Counts as one of your daily questions.</p>`}</div>`:""}`; }
function codeRow(x,sec,small){ const k=[sec,x.code,x.sub||"",x.mod||""].join("|"), on=X.open.has(k);
  return `<div class="obd-cw" data-ck="${esc(k)}" data-code="${esc(x.code)}" data-sub="${esc(x.sub||"")}" data-why="${esc(x.why||"")}" data-mod="${esc(x.mod||"")}"><button type="button" class="obd-code" aria-expanded="${on}"><b class="mono">${esc(x.code)}${x.sub?"-"+esc(x.sub):""}</b><span class="obd-cd">${esc(about(x.code))}${x.why?` <span>Type: ${esc(x.why)}.</span>`:""}<small>${esc(small)}</small></span><i class="obd-chev" aria-hidden="true"></i></button><div class="obd-why"${on?"":" hidden"}>${on?whyHTML(x):""}</div></div>`; }
const rowOf=w=>({code:w.dataset.code,sub:w.dataset.sub,why:w.dataset.why,mod:w.dataset.mod});
function redraw(k){ if(!el) return; el.querySelectorAll(".obd-cw").forEach(w=>{ if(w.dataset.ck===k&&X.open.has(k)) w.querySelector(".obd-why").innerHTML=whyHTML(rowOf(w)); }); }
function onTap(e){ const w=e.target.closest&&e.target.closest(".obd-cw"); if(!w) return; const k=w.dataset.ck, x=rowOf(w);
  if(e.target.closest("[data-askcode]")){ askCode(x,k); return; }
  const b=e.target.closest(".obd-code"); if(!b) return; const on=!X.open.has(k); if(on) X.open.add(k); else X.open.delete(k);
  b.setAttribute("aria-expanded",on); const box=w.querySelector(".obd-why"); box.hidden=!on; if(on) box.innerHTML=whyHTML(x); }
async function askCode(x,k){ const ak=x.code+"|"+(x.mod||""), ans=X.ans; if((ans[ak]||{}).busy||!X.ask) return; ans[ak]={busy:true}; redraw(k);
  const d=plain(x.code), q=`The scan shows ${x.code}${x.sub?"-"+x.sub:""}${d?" ("+d+")":""}${x.why?", failure type: "+x.why:""}${x.mod?", from "+(/^Module /.test(x.mod)?"module "+x.mod.slice(7):"the "+x.mod+" module"):""}. What are the most likely causes on this car, and what should I check first?`;
  let r=null; try{ r=await X.ask(q,X.ctx?X.ctx():""); }catch(e){ r={error:"network"}; }
  ans[ak]=r&&r.answer?{text:String(r.answer)}:{err:r&&r.error==="daily_limit"?`You\u2019ve used today\u2019s questions${r.limit?" ("+r.limit+")":""}. It resets tomorrow. Ask your manager if you need more.`:r&&r.error==="not_configured"?"The repair helper isn\u2019t switched on yet. Ask your manager.":"Couldn\u2019t reach the repair helper. Check your signal and try again."};
  if(X.ans===ans) redraw(k); }
// what the repair helper is told about the scan
function scanText(r,mods,live,volts){ const L=[], nm=a=>(a||[]).map(x=>x.code+(plain(x.code)?" ("+plain(x.code)+")":"")).join("; ");
  if(r){ L.push("OBD2 scan. Check engine light: "+(r.ready?(r.ready.mil?"on":"off"):"unknown")+(volts?". Battery "+Number(volts).toFixed(1)+" V":""));
    if((r.stored||[]).length) L.push("Stored codes: "+nm(r.stored)); if((r.pending||[]).length) L.push("Pending codes: "+nm(r.pending)); if((r.permanent||[]).length) L.push("Permanent codes: "+nm(r.permanent));
    if(r.freeze) L.push("Freeze frame for "+r.freeze.code+": "+r.freeze.rows.map(([a,b,c])=>a+" "+b+(c?" "+c:"")).join(", "));
    if(r.ready){ const nr=r.ready.monitors.filter(m=>!m[1]).map(m=>m[0]); if(nr.length) L.push("Monitors not ready: "+nr.join(", ")); } }
  const mc=(mods||[]).filter(m=>m.codes.length).map(m=>(m.name||"Module "+m.addr)+": "+m.codes.map(c=>c.code+(c.sub?"-"+c.sub:"")+(c.why?" "+c.why:"")+" ["+c.state+"]").join(", ")); if(mc.length) L.push("Module codes: "+mc.join(" | "));
  if(live) L.push("Live data (min / max / last): "+Object.values(live).map(x=>x.name+" "+x.min+" / "+x.max+" / "+x.last+(x.unit?" "+x.unit:"")).join("; "));
  return L.join("\n").slice(0,2600); }

/* ---------- connections ---------- */
const UU=["0000fff0-0000-1000-8000-00805f9b34fb","0000ffe0-0000-1000-8000-00805f9b34fb","000018f0-0000-1000-8000-00805f9b34fb","e7810a71-73ae-499d-8c15-faa9aef0c3f2","49535343-fe7d-4ae5-8fa9-9fafd205e455"];
async function blePort(all){
  const f=["OBDLink","OBD","Vgate","vLinker","IOS-V","Android-V","V-LINK","VEEPEAK","Veepeak","Carista","iCar"].map(n=>({namePrefix:n})).concat(UU.slice(0,3).map(u=>({services:[u]})));
  const dev=await navigator.bluetooth.requestDevice(all?{acceptAllDevices:true,optionalServices:UU}:{filters:f,optionalServices:UU});
  const gatt=await dev.gatt.connect(); let rx=null, tx=null;
  const svcs=await gatt.getPrimaryServices();
  svcs.sort((a,b)=>(UU.indexOf(a.uuid)+99)%99-(UU.indexOf(b.uuid)+99)%99);
  for(const s of svcs){ const cs=await s.getCharacteristics(); const n=cs.find(c=>c.properties.notify||c.properties.indicate), w=cs.find(c=>c.properties.writeWithoutResponse&&c!==n)||cs.find(c=>c.properties.write||c.properties.writeWithoutResponse); if(n&&w){ rx=n; tx=w; break; } }
  if(!rx){ gatt.disconnect(); throw new Error("That Bluetooth device isn't an OBD2 adapter this scanner knows."); }
  const td=new TextDecoder(), te=new TextEncoder(); let cb=()=>{}, gone=()=>{};
  rx.addEventListener("characteristicvaluechanged",e=>cb(td.decode(e.target.value))); await rx.startNotifications();
  dev.addEventListener("gattserverdisconnected",()=>gone());
  return {name:dev.name||"Bluetooth adapter",onData:f=>cb=f,onGone:f=>gone=f,close(){ gone=()=>{}; try{ gatt.disconnect(); }catch(e){} },
    async write(t){ const b=te.encode(t); for(let i=0;i<b.length;i+=20){ const p=b.slice(i,i+20); if(tx.properties.writeWithoutResponse&&tx.writeValueWithoutResponse) await tx.writeValueWithoutResponse(p); else if(tx.writeValueWithResponse) await tx.writeValueWithResponse(p); else await tx.writeValue(p); } }};
}
async function serialPort(){
  const p=await navigator.serial.requestPort(); await p.open({baudRate:115200,bufferSize:4096});
  const td=new TextDecoder(), te=new TextEncoder(); let cb=()=>{}, gone=()=>{}, on=true, rd=null;
  (async()=>{ try{ while(on&&p.readable){ rd=p.readable.getReader(); try{ for(;;){ const {value,done}=await rd.read(); if(done) break; cb(td.decode(value,{stream:true})); } } finally{ rd.releaseLock(); } } }catch(e){} if(on) gone(); })();
  return {name:"USB or paired adapter",onData:f=>cb=f,onGone:f=>gone=f,async write(t){ const w=p.writable.getWriter(); try{ await w.write(te.encode(t)); } finally{ w.releaseLock(); } },async close(){ on=false; gone=()=>{}; try{ if(rd) await rd.cancel(); }catch(e){} try{ await p.close(); }catch(e){} }};
}
const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);

/* ---------- frame ---------- */
const $=q=>el&&el.querySelector(q);
function open(o){
  if(el) return;
  S={o,sc:null,port:null,tab:"codes",r:null,mods:null,modsStopped:false,dirty:false,busy:"",err:"",hist:{},pick:[],pids:[],paused:false,practice:false,saved:0,gen:0};
  const prev=document.body.style.overflow; document.body.style.overflow="hidden"; const back=document.activeElement;
  el=document.createElement("div"); el.className="obd"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label","OBD2 scanner"); el.tabIndex=-1;
  X.open=new Set(); X.ans={}; X.ask=o.ask||null; X.ctx=()=>S?scanText(S.r,S.mods,liveData(),S.sc&&S.sc.volts):""; el.addEventListener("click",onTap);
  el.innerHTML='<div class="obd-load">Opening the scanner\u2026</div>'; document.body.appendChild(el); el.focus();
  S.done=()=>{ document.body.style.overflow=prev; document.removeEventListener("keydown",key,true); if(S.lock) S.lock.release().catch(()=>{}); if(el) el.remove(); el=null; S=null; if(back&&back.isConnected) back.focus(); };
  const key=e=>{ if(e.key==="Escape"&&!document.querySelector(".obd-ask")){ e.preventDefault(); e.stopPropagation(); close(); }
    if(e.key==="Tab"&&el){ const f=[...el.querySelectorAll("button:not(:disabled),a[href]")].filter(x=>x.offsetParent); if(!f.length) return; const a=document.activeElement; if(e.shiftKey&&(a===f[0]||a===el)){ e.preventDefault(); f[f.length-1].focus(); } else if(!e.shiftKey&&a===f[f.length-1]){ e.preventDefault(); f[0].focus(); } } };
  document.addEventListener("keydown",key,true);
  css(); ready().then(()=>{ if(el){ S.tesla=C.brandOf(o.ro.make,o.ro.vin)==="tesla"; paint(); } }).catch(e=>{ if(el){ el.innerHTML=`<div class="obd-load">${esc(e.message)}<br><button class="btn" type="button" data-x>Close</button></div>`; $("[data-x]").onclick=()=>S.done(); } });
}
async function close(){ if(!S) return; if(S.dirty&&!S.practice&&S.o.canSave){ const a=await ask("This scan isn't saved","Save it to the work order before you close?","Save and close","Close without saving"); if(a===null) return; if(a&&!(await save())) return; }
  if(!S) return; S.gen++; const p=S.port; S.done(); if(p) try{ await p.close(); }catch(e){} }
function ask(t,m,yes,no){ return new Promise(res=>{ const d=document.createElement("div"); d.className="obd-ask"; d.innerHTML=`<div role="alertdialog" aria-label="${esc(t)}"><h3>${esc(t)}</h3><p>${esc(m)}</p><div class="obd-row"><button class="btn" type="button" data-y>${esc(yes)}</button><button class="btn ghost" type="button" data-n>${esc(no)}</button></div></div>`;
  const fin=v=>{ d.remove(); document.removeEventListener("keydown",k,true); res(v); }, k=e=>{ if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); fin(null); } }; document.addEventListener("keydown",k,true);
  d.onclick=e=>{ if(e.target===d) fin(null); }; d.querySelector("[data-y]").onclick=()=>fin(true); d.querySelector("[data-n]").onclick=()=>fin(false); el.appendChild(d); d.querySelector("[data-y]").focus(); }); }

function paint(){
  if(!el||!S) return; const ro=S.o.ro, on=!!S.sc, y=$(".obd-main")?$(".obd-main").scrollTop:0;
  const low=on&&S.sc.volts&&S.sc.volts<12.2;
  el.innerHTML=`<header class="obd-top"><div class="obd-ttl"><b>OBD2 scanner</b><span>${ro.number?`<i class="mono">#${esc(ro.number)}</i> `:""}${esc(ro.label||"")}</span></div>
      ${on&&S.o.canSave&&!S.practice?`<button class="btn sm" type="button" data-save ${S.r&&!S.busy&&S.dirty?"":"disabled"}>${S.dirty||!S.saved?"Save to work order":"Saved"}</button>`:""}<button class="btn ghost sm" type="button" data-close>Close</button></header>
    ${on?`<div class="obd-stat"><span class="obd-dot"></span><span>${esc(S.practice?"Practice car. Nothing here is real or saved.":S.port.name)}</span><span class="mono">${esc(S.info.protocol)}</span>${S.sc.volts?`<span class="mono ${low?"bad":""}">${S.sc.volts.toFixed(1)} V</span>`:""}</div>
    <nav class="obd-tabs" role="tablist">${[["codes","Codes"],["live","Live data"],["mods","All modules"]].map(([k,l])=>`<button type="button" role="tab" aria-selected="${S.tab===k}" class="${S.tab===k?"on":""}" data-tab="${k}" ${S.busy&&S.tab!==k?"disabled":""}>${l}</button>`).join("")}</nav>`:""}
    <main class="obd-main"><div class="obd-in">${S.err?`<div class="obd-msg bad" role="alert"><b>${esc(S.err)}</b></div>`:""}
      ${low&&S.tab!=="live"?`<div class="obd-msg bad"><b>Battery is low at ${S.sc.volts.toFixed(1)} V.</b> Low voltage can set false codes. Put a charger on it before you trust this scan.</div>`:""}
      ${on?{codes:codesHTML,live:liveHTML,mods:modsHTML}[S.tab]():connectHTML()}</div></main>`;
  $(".obd-main").scrollTop=y; bind(); if(on&&S.tab==="live") liveStart();
}
const busy=t=>{ if(!S) return; S.busy=t; const b=$("[data-busy]"); if(b&&t) b.textContent=t; else paint(); };
const busyHTML=()=>`<div class="obd-busy" role="status"><i></i><span data-busy>${esc(S.busy)}</span></div>`;

/* ---------- connect ---------- */
function connectHTML(){
  if(S.busy) return busyHTML();
  const ble=!!navigator.bluetooth, ser=!!navigator.serial;
  return `${S.tesla?`<div class="obd-msg"><b>This is a Tesla.</b> Teslas don't give codes to a normal OBD2 scanner. Use Tesla Toolbox or Service Mode for this car.</div>`:""}
    <h2>Connect to the car</h2><ol class="obd-steps"><li>Plug the adapter into the OBD2 port, usually under the dash on the driver's side.</li><li>Turn the ignition on. The engine can be off.</li><li>${ble||ser?"Tap Connect and pick the adapter.":"Open the portal in a browser that can use Bluetooth."}</li></ol>
    ${ble?`<button class="btn obd-big" type="button" data-ble>Connect by Bluetooth</button><button class="obd-link" type="button" data-bleall>Adapter not in the list? Show every Bluetooth device</button>`:""}
    ${ser?`<button class="btn ghost obd-big" type="button" data-ser>${ble?"Use a USB or already paired adapter":"Connect a USB or paired adapter"}</button>`:""}
    ${!ble&&!ser?(iOS?`<div class="obd-msg"><b>Safari can't talk to a Bluetooth adapter.</b> On an iPhone or iPad, use the free Bluefy browser:<ol><li>Install Bluefy from the App Store.</li><li>Copy this link and open it in Bluefy.</li><li>Log in to the portal there. Open this car and tap Scan car.</li></ol><div class="obd-row"><a class="btn sm" href="https://apps.apple.com/app/id1492822055" target="_blank" rel="noopener">Get Bluefy</a><button class="btn ghost sm" type="button" data-copy>Copy portal link</button></div></div>`
      :`<div class="obd-msg"><b>This browser or app can't talk to an adapter.</b> Open the portal in Google Chrome on this device, then open this car again.<div class="obd-row"><button class="btn ghost sm" type="button" data-copy>Copy portal link</button></div></div>`):""}
    <button class="obd-link" type="button" data-practice>Practice with a pretend car</button>`;
}
async function connect(make){
  S.err=""; let port=null; const g=++S.gen;
  try{ port=await make(); }catch(e){ if(!S||g!==S.gen) return; if(e&&e.name==="NotFoundError"){ return; } S.err=e&&e.name==="SecurityError"?"Bluetooth is blocked for this page.":e&&e.name==="NetworkError"?"Couldn't connect to the adapter. Unplug it, plug it back in and close other scanner apps, then try again.":(e&&e.message)||"Couldn't connect."; paint(); return; }
  if(!S||g!==S.gen){ try{ port.close(); }catch(e){} return; }
  const sc=new C.Scanner(port); if(port.onGone) port.onGone(()=>{ sc.elm.drop(); if(S&&S.port===port){ S.sc=null; S.port=null; S.busy=""; S.err=S.dirty?"The adapter disconnected. Connect again to keep going. What you read is still here.":"The adapter disconnected."; S.gen++; paint(); } });
  S.port=port; busy("Waking up the adapter and finding the car\u2026");
  try{ S.info=await sc.connect(); }catch(e){ if(!S) return; S.port=null; S.busy=""; S.err=e.noCar?"The adapter works, but the car didn't answer. Check that the ignition is on and the plug is all the way in."+(S.tesla?" Teslas don't answer OBD2 scanners.":""):"The adapter connected but didn't respond like an OBD2 adapter. Unplug it, plug it back in and try again."; try{ port.close(); }catch(_){} paint(); return; }
  if(!S){ port.close(); return; }
  S.sc=sc; S.busy=""; S.pids=[]; S.hist={}; try{ if(navigator.wakeLock) S.lock=await navigator.wakeLock.request("screen"); }catch(e){}
  if(S&&!S.r) scan(); else paint();
}
async function guard(f){ const g=S.gen; S.err=""; try{ await f(); }catch(e){ if(!S||g!==S.gen) return false; S.err=e.message||"Something went wrong. Try again."; S.busy=""; paint(); return false; } if(S&&g===S.gen){ S.busy=""; paint(); } return true; }

/* ---------- codes ---------- */
const scan=()=>guard(async()=>{ busy("Reading the car\u2026"); await liveStop(); const r=await S.sc.full(busy); await S.sc.readVolts(); S.r={...r,at:new Date().toISOString()}; S.dirty=true; });
const ecuName=id=>({"7E8":"Engine","7E9":"Transmission","18DAF110":"Engine","18DAF118":"Transmission"}[id]||"Module "+id);
const list=(t,hint,a,none)=>`<section class="obd-sec"><h3>${t} <span class="mono">${a.length}</span></h3><p class="obd-hint">${hint}</p>${a.length?a.map(x=>codeRow({code:x.code,mod:ecuName(x.ecu)},t,ecuName(x.ecu))).join(""):`<p class="obd-none">${none||"None"}</p>`}</section>`;
function vinNote(vin,ro){ const a=(vin||"").toUpperCase(), b=(ro||"").trim().toUpperCase(); if(!a) return "";
  return `<div class="obd-vin"><span>VIN from the car</span><b class="mono">${esc(a)}</b>${b?(a===b?'<em class="ok">Matches the work order</em>':'<em class="bad">Different from the work order</em>'):""}</div>${b&&a!==b?`<div class="obd-msg bad"><b>Check that you're on the right car.</b> The work order says <span class="mono">${esc(b)}</span>. An engine or computer swap can also cause this.</div>`:""}`; }
function reportHTML(r,roVin,practice){ const n=r.stored.length, rd=r.ready;
  return `${practice?"":vinNote(r.vin,roVin)}
    <div class="obd-head ${n?"bad":""}"><b>${n?`${n} stored code${n>1?"s":""}`:r.incomplete?"Codes not confirmed":"No stored codes"}</b><span>${rd?`Check engine light is ${rd.mil?"on":"off"}`:"Warning light status not available"}</span></div>
    ${n||r.pending.length||r.permanent.length?`<p class="obd-hint">Tap a code for common causes and what to check.</p>`:""}
    ${r.incomplete?`<div class="obd-msg bad"><b>The car didn't give a full answer.</b> ${rd&&rd.count?`It says it has ${rd.count} code${rd.count>1?"s":""}. `:""}Don't treat this as clean. Scan again or use the XTool.</div>`:""}
    ${list("Stored","Confirmed problems.",r.stored)}${list("Pending","Seen, but not confirmed yet.",r.pending)}${list("Permanent","The car erases these itself after it passes its own test.",r.permanent,r.permanent.answered===false?"This car doesn't report these":"None")}
    ${r.freeze?`<section class="obd-sec"><h3>Freeze frame <span class="mono">${esc(r.freeze.code)}</span></h3><p class="obd-hint">What the engine was doing when the code set.</p><dl class="obd-kv">${r.freeze.rows.map(([a,b,c])=>`<dt>${esc(a)}</dt><dd class="mono">${esc(b)} ${esc(c)}</dd>`).join("")}</dl></section>`:""}
    ${rd?`<section class="obd-sec"><h3>Smog readiness</h3><p class="obd-hint">${rd.monitors.every(m=>m[1])?"Every self-test is finished.":`${rd.monitors.filter(m=>!m[1]).length} self-test${rd.monitors.filter(m=>!m[1]).length>1?"s":""} not finished.`}</p><dl class="obd-kv">${rd.monitors.map(([a,ok])=>`<dt>${esc(a)}</dt><dd class="${ok?"ok":"wait"}">${ok?"Ready":"Not ready"}</dd>`).join("")}</dl></section>`:""}`; }
function codesHTML(){ if(S.busy) return busyHTML(); if(!S.r) return `<button class="btn obd-big" type="button" data-scan>Scan the car</button>`;
  const any=S.r.stored.length||S.r.pending.length||S.r.incomplete;
  return reportHTML(S.r,S.o.ro.vin,S.practice)+`<div class="obd-row obd-acts"><button class="btn" type="button" data-scan>Scan again</button>${any&&(S.o.canSave||S.practice)?`<button class="btn ghost" type="button" data-clear>Clear engine codes</button>`:""}</div>`; }
async function clear(){
  const a=await ask("Clear the engine codes?","The scan is saved to the work order first. Clearing also erases the freeze frame and resets smog readiness, so the car can't pass smog until it's driven again. Ignition on, engine off.","Clear codes","Cancel"); if(!a||!S) return;
  if(!S.practice&&!(await save())) return;
  const before=[...S.r.stored,...S.r.pending].map(x=>x.code);
  const ok=await guard(async()=>{ busy("Clearing\u2026"); await S.sc.clearEngineCodes(); busy("Reading again\u2026"); await new Promise(r=>setTimeout(r,S.practice?200:2500)); const r=await S.sc.full(busy); S.r={...r,at:new Date().toISOString(),cleared:before}; S.mods=null; S.dirty=true; });
  if(ok&&S&&!S.practice) await save("clear");
}

/* ---------- live data ---------- */
let loop=null;
function liveHTML(){ if(!S.pids.length&&!S.err) return `<div class="obd-busy" role="status"><i></i><span>Finding what this car can show\u2026</span></div>`; const P=C.PIDS;
  return `<div class="obd-row"><button class="btn sm" type="button" data-pause>${S.paused?"Resume":"Pause"}</button><button class="btn ghost sm" type="button" data-reset>Reset min and max</button><span class="obd-hint" data-rate></span></div>
    <div class="obd-tiles">${S.pick.map(p=>`<figure class="obd-tile" data-p="${p}"><figcaption>${esc(P[p][0])}</figcaption><div class="obd-val"><b class="mono" data-v>\u2013</b> <span>${esc(P[p][1])}</span></div><canvas height="56" aria-hidden="true"></canvas><div class="obd-mm mono" data-mm></div></figure>`).join("")||'<p class="obd-none">Pick a reading below.</p>'}</div>
    <h3>Readings</h3><p class="obd-hint">Fewer readings update faster.</p><div class="obd-chips">${S.pids.map(p=>`<button type="button" data-pid="${p}" aria-pressed="${S.pick.includes(p)}" class="${S.pick.includes(p)?"on":""}">${esc(P[p][0])}</button>`).join("")}</div>`; }
async function liveStart(){ if(loop||!S.sc) { drawAll(); return; } const me={}, g=S.gen; loop=me; me.end=(async()=>{
  try{ if(!S.pids.length){ const l=await S.sc.supported(); if(!S||g!==S.gen||loop!==me) return; S.pids=l; if(!l.length){ S.err="This car didn't list any live readings."; paint0(me); return; } S.pick=l.slice(0,6); paint0(me); }
    while(S&&g===S.gen&&loop===me&&S.tab==="live"){ if(S.paused||!S.pick.length||document.hidden){ await new Promise(r=>setTimeout(r,200)); continue; }
      const t0=performance.now(), v=await S.sc.live(S.pick.slice()); if(!S||g!==S.gen) return; const t=Date.now();
      for(const p in v) if(v[p]!==null){ const h=S.hist[p]||(S.hist[p]={d:[],min:Infinity,max:-Infinity}); h.d.push([t,v[p]]); if(h.d.length>3000) h.d.splice(0,1000); h.min=Math.min(h.min,v[p]); h.max=Math.max(h.max,v[p]); if(S.r) S.dirty=true; }
      drawAll(); const r=$("[data-rate]"); if(r) r.textContent=(1000/Math.max(1,performance.now()-t0)).toFixed(1)+" updates a second"; const b=$("[data-save]"); if(b&&S.dirty&&S.r) { b.disabled=false; b.textContent="Save to work order"; }
      await new Promise(r=>setTimeout(r,S.practice?80:0)); }
  }catch(e){ if(S&&g===S.gen){ S.err=e.message; loop=null; S.tab="codes"; paint(); } } finally{ if(loop===me) loop=null; } })(); }
const paint0=()=>{ paint(); };
async function liveStop(){ const l=loop; loop=null; if(l&&l.end) await l.end.catch(()=>{}); }
function drawAll(hover){ if(!el||!S) return; const cs=getComputedStyle(el), ink=cs.getPropertyValue("--ink").trim()||"#111", line=cs.getPropertyValue("--hairline").trim()||"#ddd", now=Date.now(), W=60000;
  el.querySelectorAll(".obd-tile").forEach(t=>{ const p=t.dataset.p, h=S.hist[p]; if(!h||!h.d.length) return; const cv=t.querySelector("canvas"), w=cv.clientWidth, H=56, dp=devicePixelRatio||1; if(cv.width!==Math.round(w*dp)){ cv.width=Math.round(w*dp); cv.height=H*dp; }
    const end=S.paused?h.d[h.d.length-1][0]:now, d=h.d.filter(x=>x[0]>=end-W), c=cv.getContext("2d"); c.setTransform(dp,0,0,dp,0,0); c.clearRect(0,0,w,H);
    let lo=Math.min(...d.map(x=>x[1])), hi=Math.max(...d.map(x=>x[1])); if(!d.length) return; const min=Math.max(1e-3,Math.abs(hi)*0.04); if(hi-lo<min){ const m=(hi+lo)/2; lo=m-min/2; hi=m+min/2; }
    const X=x=>w-4-(end-x)/W*(w-8), Y=v=>H-6-(v-lo)/(hi-lo)*(H-12); c.strokeStyle=line; c.lineWidth=1; c.beginPath(); c.moveTo(0,H-.5); c.lineTo(w,H-.5); c.stroke();
    c.strokeStyle=ink; c.lineWidth=2; c.lineJoin="round"; c.beginPath(); d.forEach((x,i)=>i?c.lineTo(X(x[0]),Y(x[1])):c.moveTo(X(x[0]),Y(x[1]))); c.stroke();
    let cur=d[d.length-1], hv=t._hx; if(hv!=null){ cur=d.reduce((a,b)=>Math.abs(X(b[0])-hv)<Math.abs(X(a[0])-hv)?b:a); c.lineWidth=1; c.beginPath(); c.moveTo(X(cur[0]),0); c.lineTo(X(cur[0]),H); c.stroke(); }
    c.fillStyle=ink; c.beginPath(); c.arc(X(cur[0]),Y(cur[1]),4,0,7); c.fill();
    t.querySelector("[data-v]").textContent=cur[1]; t.querySelector("[data-mm]").textContent=hv!=null?`${Math.round((end-cur[0])/1000)} s ago`:`min ${h.min}  max ${h.max}`; }); }
function liveData(){ const o={}; for(const p in S.hist){ const h=S.hist[p], n=h.d.length; if(!n) continue; const k=Math.max(1,Math.ceil(n/200)), t0=h.d[0][0]; o[p]={name:C.PIDS[p][0],unit:C.PIDS[p][1],min:h.min,max:h.max,last:h.d[n-1][1],series:h.d.filter((x,i)=>i%k===0||i===n-1).map(x=>[Math.round((x[0]-t0)/100)/10,x[1]])}; } return Object.keys(o).length?o:null; }

/* ---------- modules ---------- */
const modRow=m=>`<div class="obd-mod ${m.codes.length?"has":""}"><div class="obd-mh"><b>${esc(m.name||"Module "+m.addr)}</b><span class="mono">${esc(m.addr)}</span><em class="${!m.read?"wait":m.codes.length?"bad":"ok"}">${!m.read?"Wouldn't share codes":m.codes.length?`${m.codes.length} code${m.codes.length>1?"s":""}`:"No codes"}</em></div>${m.label||m.part?`<small class="mono">${esc([m.label,m.part].filter(Boolean).join(" \u00b7 "))}</small>`:""}
  ${m.codes.map(c=>codeRow({code:c.code,sub:c.sub,why:c.why,mod:m.name||"Module "+m.addr},"m"+m.addr,c.state)).join("")}</div>`;
const modsList=(ms,stopped)=>{ const bad=ms.filter(m=>m.codes.length), rest=ms.filter(m=>!m.codes.length), n=bad.reduce((a,m)=>a+m.codes.length,0), nr=ms.filter(m=>!m.read).length;
  return `<div class="obd-head ${n?"bad":""}"><b>${n?`${n} code${n>1?"s":""} in ${bad.length} module${bad.length>1?"s":""}`:ms.length?"No module codes found":"No modules answered"}</b><span>${ms.length} module${ms.length===1?"":"s"} answered${nr?`, ${nr} wouldn't share codes`:""}${stopped?". Scan was stopped early":""}</span></div>
  <div class="obd-msg">A module that isn't listed didn't answer. That doesn't mean it has no codes. If ABS or airbag is missing, check it with the XTool.</div>${bad.map(modRow).join("")}${rest.map(modRow).join("")}<p class="obd-hint">Names come from the usual address on this brand. Confirm before you order a module.</p>`; };
function modsHTML(){ if(S.busy) return `${busyHTML()}<progress class="obd-prog" max="1" value="0"></progress><button class="btn ghost" type="button" data-stop>Stop</button>`;
  const b=C.brandOf(S.o.ro.make,(S.r&&S.r.vin)||S.o.ro.vin), warn=b==="gm"||b==="other"?`<div class="obd-msg"><b>Expect gaps on this brand.</b> Its ABS and airbag may not answer this scanner. Use the XTool for those.</div>`:"";
  if(!S.mods) return `<h2>Scan every module</h2><p>Looks for ABS, airbag, steering, body and other computers and reads their codes. It takes about a minute or two. It only reads. It doesn't clear or change anything.</p>${warn}<ol class="obd-steps"><li>Car parked, ignition on, engine off.</li><li>Battery charged, or a charger connected.</li></ol><button class="btn obd-big" type="button" data-mods>Scan all modules</button>`;
  return modsList(S.mods,S.modsStopped)+`<div class="obd-row obd-acts"><button class="btn" type="button" data-mods>Scan again</button></div>`; }
const scanMods=()=>guard(async()=>{ S.stop=false; busy("Looking for modules\u2026"); paint(); await liveStop(); const ro=S.o.ro, me=S;
  const ms=await S.sc.modules(S.practice?"Subaru":ro.make,(S.r&&S.r.vin)||ro.vin,p=>{ if(S!==me) return; const b=$("[data-busy]"), g=$(".obd-prog"); S.busy=p.phase==="find"?`Looking for modules. ${p.found} found.`:`Reading module ${p.done+1} of ${p.total}\u2026`; if(b) b.textContent=S.busy; if(g){ g.max=p.total||1; g.value=p.done; } },()=>!S||S!==me||S.stop);
  if(S!==me) return; S.mods=[...ms]; S.modsStopped=ms.stopped; if(!S.r){ const r=await S.sc.full(busy); S.r={...r,at:new Date().toISOString()}; } S.dirty=true; });

/* ---------- save ---------- */
async function save(kind){ if(!S||!S.r||S.practice||!S.o.canSave) return false; const b=$("[data-save]"); if(b){ b.disabled=true; b.textContent="Saving\u2026"; }
  const r=S.r, codes=[...new Set([...r.stored,...r.pending,...r.permanent].map(x=>x.code).concat((S.mods||[]).flatMap(m=>m.codes.map(c=>c.code))))], me=S;
  const data={v:1,at:r.at,adapter:S.sc?S.sc.adapter:"",protocol:S.info.protocol,volts:S.sc?S.sc.volts:null,ready:r.ready,stored:[...r.stored],pending:[...r.pending],permanent:[...r.permanent],freeze:r.freeze,incomplete:r.incomplete,cleared:r.cleared||null,modules:S.mods,modulesStopped:S.modsStopped,live:liveData()};
  try{ await S.o.save({kind:kind||"scan",vin:r.vin||null,codes,data}); if(S!==me) return true; S.dirty=false; S.saved++; S.err=""; paint(); return true; }
  catch(e){ if(S!==me) return false; S.err="Not saved: "+((e&&e.message)||"check the internet connection")+". Your scan is still here, so try again."; paint(); return false; } }

function bind(){ const on=(q,f)=>el.querySelectorAll(q).forEach(b=>b.onclick=f);
  on("[data-close]",close); on("[data-save]",()=>save()); on("[data-ble]",()=>connect(()=>blePort(false))); on("[data-bleall]",()=>connect(()=>blePort(true))); on("[data-ser]",()=>connect(serialPort));
  on("[data-practice]",()=>{ S.practice=true; S.r=null; S.dirty=false; connect(async()=>Object.assign(new C.PracticePort({running:S.o.practiceRunning!==false}),{name:"Practice car"})); });
  on("[data-copy]",async e=>{ try{ await navigator.clipboard.writeText(S.o.link||location.href); e.target.textContent="Copied"; }catch(_){ e.target.textContent=S.o.link||location.href; } });
  on("[data-tab]",async e=>{ if(S.busy) return; S.tab=e.currentTarget.dataset.tab; S.err=""; if(S.tab!=="live") await liveStop(); if(S) paint(); const t=$(`[data-tab="${S.tab}"]`); if(t) t.focus({preventScroll:true}); });
  on("[data-scan]",scan); on("[data-clear]",clear); on("[data-mods]",scanMods); on("[data-stop]",e=>{ S.stop=true; e.target.disabled=true; e.target.textContent="Stopping\u2026"; });
  on("[data-pause]",e=>{ S.paused=!S.paused; e.target.textContent=S.paused?"Resume":"Pause"; }); on("[data-reset]",()=>{ S.hist={}; paint(); });
  on("[data-pid]",e=>{ const p=e.currentTarget.dataset.pid; S.pick=S.pick.includes(p)?S.pick.filter(x=>x!==p):[...S.pick,p]; paint(); const b=$(`[data-pid="${p}"]`); if(b) b.focus({preventScroll:true}); });
  el.querySelectorAll(".obd-tile canvas").forEach(c=>{ const t=c.parentElement; c.onpointermove=e=>{ t._hx=e.offsetX; drawAll(); }; c.onpointerleave=c.onpointercancel=()=>{ t._hx=null; drawAll(); }; });
}

/* ---------- a saved scan ---------- */
async function view(row,o){ if(el) return; await ready(); const d=row.data||{}, prev=document.body.style.overflow, back=document.activeElement; document.body.style.overflow="hidden";
  X.open=new Set(); X.ans={}; X.ask=o.ask||null; X.ctx=()=>scanText({...d,stored:d.stored||[],pending:d.pending||[],permanent:d.permanent||[]},d.modules,d.live,d.volts);
  const A=a=>a||[]; el=document.createElement("div"); el.className="obd"; el.addEventListener("click",onTap); el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); el.setAttribute("aria-label","Saved scan"); el.tabIndex=-1;
  el.innerHTML=`<header class="obd-top"><div class="obd-ttl"><b>${row.kind==="clear"?"Codes cleared":"Saved scan"}</b><span>${esc(o.label||"")}</span></div><button class="btn ghost sm" type="button" data-close>Close</button></header>
    <div class="obd-stat"><span>${esc(new Date(row.taken_at).toLocaleString([],{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit"}))}</span><span>${esc(o.who||"")}</span>${d.volts?`<span class="mono">${esc(Number(d.volts).toFixed(1))} V</span>`:""}</div>
    <main class="obd-main"><div class="obd-in">${A(d.cleared).length?`<div class="obd-msg"><b>Cleared:</b> <span class="mono">${esc(d.cleared.join(", "))}</span>. Below is what came back right after.</div>`:""}${reportHTML({...d,vin:row.vin,stored:A(d.stored),pending:A(d.pending),permanent:A(d.permanent)},row.vin_match===null?"":row.vin_match?row.vin:(o.vin||"\u2014"))}
    ${d.modules?`<h2 class="obd-h">All modules</h2>${modsList(d.modules,d.modulesStopped)}`:""}
    ${d.live?`<h2 class="obd-h">Live data</h2><table class="obd-tb"><thead><tr><th>Reading</th><th>Min</th><th>Max</th><th>Last</th></tr></thead><tbody>${Object.values(d.live).map(x=>`<tr><td>${esc(x.name)}${x.unit?` <small>${esc(x.unit)}</small>`:""}</td><td class="mono">${esc(x.min)}</td><td class="mono">${esc(x.max)}</td><td class="mono">${esc(x.last)}</td></tr>`).join("")}</tbody></table>`:""}</div></main>`;
  const fin=()=>{ document.removeEventListener("keydown",k,true); document.body.style.overflow=prev; el.remove(); el=null; if(back&&back.isConnected) back.focus(); }, k=e=>{ if(e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); fin(); } };
  document.addEventListener("keydown",k,true); el.querySelector("[data-close]").onclick=fin; document.body.appendChild(el); el.focus(); }

function css(){ if(document.getElementById("obdCss")) return; const s=document.createElement("style"); s.id="obdCss"; s.textContent=`
.obd{position:fixed;inset:0;z-index:9000;background:var(--paper,#F5F5F3);color:var(--ink,#111);font-family:var(--sans,Montserrat,Arial,sans-serif);font-size:15px;line-height:1.45;display:flex;flex-direction:column;outline:0;padding-top:env(safe-area-inset-top)}
.obd .mono{font-family:var(--mono,"JetBrains Mono",monospace)}.obd h2{font-size:20px;margin:0 0 8px}.obd h3{font-size:15px;margin:0}.obd h3 .mono{font-weight:500;color:var(--steel)}.obd p{margin:0 0 12px;max-width:62ch}
.obd-load{margin:auto;text-align:center;padding:24px}.obd-top{display:flex;align-items:center;gap:8px;padding:10px 16px;background:var(--surface,#fff);border-top:6px solid var(--ink)}.obd-ttl{flex:1;min-width:0}.obd-ttl b{display:block;font-size:15px}.obd-ttl span{display:block;font-size:13px;color:var(--steel);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.obd-ttl i{font-style:normal}
.obd-top .btn{white-space:nowrap;flex:none}.obd-stat{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;padding:6px 16px 10px;background:var(--surface,#fff);font-size:12.5px;color:var(--steel)}.obd-dot{width:8px;height:8px;background:var(--green);border-radius:50%;margin-right:-8px}
.obd-tabs{display:flex;background:var(--surface,#fff);border-bottom:1px solid var(--hairline);padding:0 8px}.obd-tabs button{flex:1;max-width:170px;min-height:46px;background:none;border:0;border-bottom:3px solid transparent;font:600 14px var(--sans);color:var(--steel);cursor:pointer}.obd-tabs button.on{color:var(--ink);border-color:var(--red)}.obd-tabs button:disabled{opacity:.45;cursor:default}
.obd-main{flex:1;overflow:auto;-webkit-overflow-scrolling:touch}.obd-in{max-width:760px;margin:0 auto;padding:20px 16px calc(40px + env(safe-area-inset-bottom))}
.obd-steps{padding-left:20px;margin:0 0 18px}.obd-steps li{margin:6px 0}.obd-big{display:block;width:100%;min-height:52px;margin:0 0 8px;font-size:16px}.obd-link{display:block;background:none;border:0;padding:12px 0;min-height:44px;color:var(--ink);font:500 14px var(--sans);text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:left}
.obd-msg{background:var(--surface,#fff);border:1px solid var(--hairline);padding:12px 14px;margin:0 0 14px;font-size:14px}.obd-msg.bad{background:var(--red-tint);border-color:var(--red)}.obd-msg ol{padding-left:20px;margin:8px 0}
.obd-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.obd-acts{margin-top:20px}.obd-busy{display:flex;align-items:center;gap:12px;padding:28px 0;font-weight:600}.obd-busy i{width:22px;height:22px;border:3px solid var(--hairline);border-top-color:var(--red);border-radius:50%;animation:obdS .8s linear infinite;flex:none}@keyframes obdS{to{transform:rotate(1turn)}}
.obd-prog{width:100%;height:6px;margin-bottom:16px;accent-color:var(--red)}.obd-head{padding:14px 16px;background:var(--ink);color:var(--on-ink,#fff);margin-bottom:14px}.obd-head.bad{background:var(--red);color:#fff}.obd-head b{display:block;font-size:20px}.obd-head span{font-size:13.5px}
.obd-vin{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;margin-bottom:12px;font-size:13px}.obd-vin span{color:var(--steel)}.obd em{font-style:normal;font-weight:600;font-size:13px}.obd .ok{color:var(--green)}.obd .bad:not(.obd-msg):not(.obd-head){color:var(--red);font-weight:600}.obd .wait{color:var(--steel)}
.obd-sec{background:var(--surface,#fff);border:1px solid var(--hairline);padding:14px;margin-bottom:12px}.obd-hint{font-size:13px;color:var(--steel);margin:2px 0 8px!important}.obd-none{color:var(--steel);margin:0!important}.obd-cw{border-top:1px solid var(--hairline)}.obd-code{display:grid;grid-template-columns:104px 1fr 14px;gap:10px;align-items:start;width:100%;min-height:44px;padding:10px 0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}.obd-code>b{font-size:15px}.obd-cd{display:block;min-width:0}
.obd-chev{width:9px;height:9px;margin-top:4px;border-right:2px solid var(--steel);border-bottom:2px solid var(--steel);transform:rotate(45deg);transition:transform .15s}.obd-code[aria-expanded=true] .obd-chev{transform:rotate(225deg);margin-top:9px}.obd-code:hover .obd-chev{border-color:var(--ink)}
.obd-why{padding:0 0 16px;font-size:14px}.obd-why h4{font-size:13px;margin:10px 0 0}.obd-why ol{margin:4px 0 0;padding-left:22px}.obd-why li{margin:5px 0}.obd-ai{margin-top:14px;padding-top:12px;border-top:1px dashed var(--hairline)}.obd-ai h4{margin-top:0}.obd-ans{white-space:pre-wrap;overflow-wrap:anywhere;margin:6px 0!important;max-width:none!important}.obd-busy.sm{padding:6px 0;font-weight:500}.obd small{display:block;font-size:12.5px;color:var(--steel);margin-top:2px}
.obd-kv{display:grid;grid-template-columns:1fr auto;margin:0;font-size:14px}.obd-kv dt,.obd-kv dd{margin:0;padding:7px 0;border-top:1px solid var(--hairline)}.obd-kv dd{text-align:right}
.obd-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin:12px 0 22px}.obd-tile{margin:0;background:var(--surface,#fff);border:1px solid var(--hairline);padding:12px;min-width:0}.obd-tile figcaption{font-size:13px;color:var(--steel)}.obd-val b{font-size:26px;font-weight:600;font-variant-numeric:tabular-nums}.obd-val span{font-size:13px;color:var(--steel)}.obd-tile canvas{width:100%;height:56px;display:block;touch-action:pan-y}.obd-mm{font-size:12px;color:var(--steel);margin-top:6px;white-space:pre}
.obd-chips{display:flex;flex-wrap:wrap;gap:8px}.obd-chips button{min-height:40px;padding:0 12px;border:1px solid var(--hairline);background:var(--surface,#fff);color:var(--ink);font:500 13px var(--sans);cursor:pointer}.obd-chips .on{background:var(--ink);color:var(--on-ink,#fff);border-color:var(--ink)}
.obd-mod{background:var(--surface,#fff);border:1px solid var(--hairline);padding:12px 14px;margin-bottom:8px}.obd-mh{display:flex;gap:10px;align-items:baseline}.obd-mh span{font-size:12.5px;color:var(--steel);flex:1}.obd-mod .obd-cw{margin-top:0}.obd-mod .obd-mh+.obd-cw,.obd-mod small+.obd-cw{margin-top:8px}.obd-h{margin:26px 0 10px!important}
.obd-tb{width:100%;border-collapse:collapse;background:var(--surface,#fff);font-size:14px}.obd-tb th,.obd-tb td{padding:8px 10px;border:1px solid var(--hairline);text-align:right}.obd-tb th:first-child,.obd-tb td:first-child{text-align:left}.obd-tb small{display:inline}
.obd-ask{position:absolute;inset:0;background:rgba(0,0,0,.55);display:grid;place-items:center;padding:16px;z-index:2}.obd-ask>div{background:var(--surface,#fff);padding:20px;max-width:420px;border-top:6px solid var(--ink)}.obd-ask p{margin:8px 0 14px}
.obd button:focus-visible,.obd a:focus-visible{outline:3px solid var(--red);outline-offset:2px}
@media(max-width:480px){.obd-tiles{grid-template-columns:1fr 1fr}.obd-val b{font-size:21px}.obd-tile{padding:10px}.obd-code{grid-template-columns:92px 1fr 14px}}
@media(prefers-reduced-motion:reduce){.obd-busy i{animation-duration:3s}.obd-chev{transition:none}}`; document.head.appendChild(s); }
window.OBDScanner={open,view};
})();
