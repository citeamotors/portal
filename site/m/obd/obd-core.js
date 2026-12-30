/* Citea Motors OBD2 scanner: the engine. No screens in here, so tools/obd/test.js can run it in Node.
   Talks to any ELM327-style adapter (OBDLink CX, OBDLink MX+, vLinker and so on) through a "port":
   {write(text) -> Promise, onData(fn), close()}.
   It only READS the car, with one exception: clearEngineCodes() (OBD2 mode 04). */
(function(root){
"use strict";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hex=(n,w=2)=>Number(n).toString(16).toUpperCase().padStart(w,"0");

/* ---------- adapter: one command at a time, each answer ends with ">" ---------- */
class Elm{
  constructor(port){ this.port=port; this.buf=""; this.wait=null; this.q=Promise.resolve(); this.dead=false; this.log=[];
    port.onData(t=>this._in(t)); }
  _in(t){ this.buf+=String(t).replace(/\0/g,""); const i=this.buf.lastIndexOf(">"); if(i<0) return;
    const out=this.buf.slice(0,i); this.buf=this.buf.slice(i+1); if(this.wait){ const w=this.wait; this.wait=null; w(out); } }
  drop(){ this.dead=true; if(this.wait){ const w=this.wait; this.wait=null; w(null); } }
  cmd(c,ms=5000){ const run=()=>this._cmd(c,ms); const p=this.q.then(run,run); this.q=p.catch(()=>{}); return p; }
  async _cmd(c,ms){
    if(this.dead) throw new Error("The adapter disconnected.");
    this.buf=""; let timer;
    const got=new Promise((res,rej)=>{ this.wait=res; timer=setTimeout(()=>{ this.wait=null; rej(Object.assign(new Error("The adapter didn't answer."),{timeout:true,cmd:c})); },ms); });
    got.catch(()=>{});
    let txt;
    try{ await this.port.write(c+"\r"); txt=await got; }
    catch(e){ this.wait=null; if(e.timeout&&!this.dead){ try{ await this.port.write(" "); await sleep(250); }catch(_){} this.buf=""; } throw e; }
    finally{ clearTimeout(timer); }
    if(txt===null) throw new Error("The adapter disconnected.");
    const lines=txt.split(/[\r\n]+/).map(s=>s.replace(/^(SEARCHING\.*|BUS INIT:?\s*\.*(OK)?)/i,"").trim()).filter(s=>s&&s.replace(/\s/g,"").toUpperCase()!==c.replace(/\s/g,"").toUpperCase());
    this.log.push([c,lines.join(" | ")]); if(this.log.length>400) this.log.shift();
    return lines;
  }
}

/* ---------- raw lines -> whole messages ---------- */
const isCan=p=>p>=6&&p<=9, is29=p=>p===7||p===9;
function messages(lines,proto){
  const out=[], open={};
  for(const raw of lines){
    const s=raw.replace(/\s/g,"").toUpperCase(); if(!/^[0-9A-F]+$/.test(s)) continue;
    if(isCan(proto)){
      const n=is29(proto)?8:3; if(s.length<n+2||(s.length-n)%2) continue;
      const id=s.slice(0,n), b=(s.slice(n).match(/../g)||[]).map(x=>parseInt(x,16)), t=b[0]>>4;
      if(t===0){ const len=b[0]&15; if(len&&b.length>len) out.push({id,data:b.slice(1,1+len)}); }
      else if(t===1){ open[id]={len:((b[0]&15)<<8)|b[1],data:b.slice(2),next:1}; }
      else if(t===2&&open[id]){ const o=open[id]; if((b[0]&15)!==o.next){ delete open[id]; continue; } o.next=(o.next+1)&15; o.data.push(...b.slice(1));
        if(o.data.length>=o.len){ out.push({id,data:o.data.slice(0,o.len)}); delete open[id]; } }
    } else {
      if(s.length%2||s.length<10) continue; const b=s.match(/../g).map(x=>parseInt(x,16));
      out.push({id:hex(b[2]),data:b.slice(3,-1)});
    }
  }
  return out;
}
const busProblem=lines=>{ const t=lines.join(" ").toUpperCase();
  return /UNABLE TO CONNECT/.test(t)?"unable":/BUS ?ERROR|CAN ERROR|FB ERROR|BUS INIT.*ERROR|DATA ERROR|RX ERROR/.test(t)?"bus":/LV RESET|LP ALERT|ACT ALERT/.test(t)?"power":/BUFFER FULL/.test(t)?"full":/STOPPED/.test(t)?"stopped":""; };

/* ---------- codes ---------- */
const dtc=(a,b)=>"PCBU"[a>>6]+((a>>4)&3)+hex(((a&15)<<8)|b,3);
function dtcList(data,can){ const d=can?data.slice(2):data.slice(1), out=[]; for(let i=0;i+1<d.length;i+=2) if(d[i]||d[i+1]) out.push(dtc(d[i],d[i+1])); return out; }
const FTB={"01":"general electrical failure","02":"general signal failure","08":"bus signal or message failure","09":"component failure","11":"short to ground","12":"short to battery","13":"open circuit","14":"short to ground or open","15":"short to battery or open","16":"voltage too low","17":"voltage too high","18":"current too low","19":"current too high","1A":"resistance too low","1B":"resistance too high","1C":"voltage out of range","1F":"intermittent","23":"signal stuck low","24":"signal stuck high","29":"signal invalid","2F":"signal erratic","31":"no signal","44":"data memory failure","49":"internal electronic failure","4B":"over temperature","54":"calibration missing","55":"not configured","62":"signals don't agree","64":"signal not plausible","71":"actuator stuck","72":"actuator stuck open","73":"actuator stuck closed","77":"can't reach commanded position","81":"invalid data received","87":"missing message","92":"performance or incorrect operation","93":"no operation","96":"component internal failure","9A":"operating conditions"};
// UDS service 19 02: only codes that are failing now, pending or confirmed (many modules also list every code they could ever set)
function udsCodes(data){ const out=[]; for(let i=3;i+3<data.length;i+=4){ const st=data[i+3]; if(!(st&0x0D)||!(data[i]||data[i+1])) continue; const f=hex(data[i+2]);
    out.push({code:dtc(data[i],data[i+1]),sub:f==="00"?"":f,why:FTB[f]||"",state:st&1?"Active now":st&8?"Stored":"Pending"}); } return out; }
function kwpCodes(data){ const out=[]; for(let i=2;i+2<data.length;i+=3) if(data[i]||data[i+1]) out.push({code:dtc(data[i],data[i+1]),sub:"",why:"",state:(data[i+2]&0x60)===0x60?"Active now":"Stored"}); return out; }

/* ---------- readiness (mode 01 PID 01) ---------- */
function readiness(b){ const [A,B,C,D]=b, diesel=!!(B&8), m=[], add=(n,s,i)=>{ if(s) m.push([n,!i]); };
  add("Misfire",B&1,B&16); add("Fuel system",B&2,B&32); add("Components",B&4,B&64);
  const L=diesel?["NMHC catalyst","NOx / SCR","","Boost pressure","","Exhaust gas sensor","Particulate filter","EGR / VVT"]:["Catalyst","Heated catalyst","EVAP","Secondary air","A/C or particulate filter","O2 sensors","O2 sensor heaters","EGR / VVT"];
  L.forEach((n,i)=>{ if(n) add(n,C&(1<<i),D&(1<<i)); });
  return {mil:!!(A&128),count:A&127,diesel,monitors:m}; }

/* ---------- live data (US units) ---------- */
const F=c=>c*9/5+32, r1=n=>Math.round(n*10)/10, r2=n=>Math.round(n*100)/100, w=(a,b)=>a*256+b;
const trim=a=>r1(a*100/128-100), pct=a=>r1(a*100/255), volt=(a,b)=>r2(a/200);
const PIDS={
  "04":["Engine load","%",1,pct],"05":["Coolant temp","°F",1,a=>Math.round(F(a-40))],
  "06":["Short fuel trim B1","%",1,trim],"07":["Long fuel trim B1","%",1,trim],"08":["Short fuel trim B2","%",1,trim],"09":["Long fuel trim B2","%",1,trim],
  "0A":["Fuel pressure","psi",1,a=>r1(a*3*0.145038)],"0B":["Intake manifold pressure","psi",1,a=>r1(a*0.145038)],
  "0C":["Engine speed","rpm",2,(a,b)=>Math.round(w(a,b)/4)],"0D":["Vehicle speed","mph",1,a=>Math.round(a*0.621371)],
  "0E":["Ignition timing","° BTDC",1,a=>r1(a/2-64)],"0F":["Intake air temp","°F",1,a=>Math.round(F(a-40))],
  "10":["Mass air flow","g/s",2,(a,b)=>r2(w(a,b)/100)],"11":["Throttle position","%",1,pct],
  "14":["O2 sensor B1S1","V",2,volt],"15":["O2 sensor B1S2","V",2,volt],"16":["O2 sensor B1S3","V",2,volt],"17":["O2 sensor B1S4","V",2,volt],
  "18":["O2 sensor B2S1","V",2,volt],"19":["O2 sensor B2S2","V",2,volt],"1A":["O2 sensor B2S3","V",2,volt],"1B":["O2 sensor B2S4","V",2,volt],
  "1F":["Run time since start","sec",2,w],"21":["Miles driven with light on","mi",2,(a,b)=>Math.round(w(a,b)*0.621371)],
  "23":["Fuel rail pressure","psi",2,(a,b)=>Math.round(w(a,b)*10*0.145038)],
  "24":["Air-fuel ratio B1S1","lambda",4,(a,b)=>Math.round(w(a,b)/32.768)/1000],"28":["Air-fuel ratio B2S1","lambda",4,(a,b)=>Math.round(w(a,b)/32.768)/1000],
  "2C":["Commanded EGR","%",1,pct],"2E":["Commanded EVAP purge","%",1,pct],"2F":["Fuel level","%",1,pct],
  "30":["Warm-ups since clear","",1,a=>a],"31":["Miles since clear","mi",2,(a,b)=>Math.round(w(a,b)*0.621371)],
  "33":["Barometric pressure","psi",1,a=>r1(a*0.145038)],
  "34":["Air-fuel ratio B1S1 (current)","lambda",4,(a,b)=>Math.round(w(a,b)/32.768)/1000],"38":["Air-fuel ratio B2S1 (current)","lambda",4,(a,b)=>Math.round(w(a,b)/32.768)/1000],
  "3C":["Catalyst temp B1S1","°F",2,(a,b)=>Math.round(F(w(a,b)/10-40))],"3D":["Catalyst temp B2S1","°F",2,(a,b)=>Math.round(F(w(a,b)/10-40))],
  "42":["Control module voltage","V",2,(a,b)=>r2(w(a,b)/1000)],"43":["Absolute load","%",2,(a,b)=>r1(w(a,b)*100/255)],
  "44":["Commanded air-fuel ratio","lambda",2,(a,b)=>Math.round(w(a,b)/32.768)/1000],"45":["Relative throttle","%",1,pct],
  "46":["Outside air temp","°F",1,a=>Math.round(F(a-40))],"49":["Accelerator pedal D","%",1,pct],"4C":["Commanded throttle","%",1,pct],
  "52":["Ethanol in fuel","%",1,pct],"59":["Fuel rail pressure (absolute)","psi",2,(a,b)=>Math.round(w(a,b)*10*0.145038)],
  "5B":["Hybrid battery charge","%",1,pct],"5C":["Engine oil temp","°F",1,a=>Math.round(F(a-40))],"5E":["Fuel rate","L/h",2,(a,b)=>r2(w(a,b)/20)]
};
const PID_FIRST=["0C","05","06","07","08","09","0B","10","42","0D"];
function pidValue(p,b){ const d=PIDS[p]; return d&&b.length>=d[2]?d[3](...b):null; }

/* ---------- modules ---------- */
// Usual addresses, for naming only. A car can differ, so the screen says "usually".
const MOD={
  ford:{"7E0":"Engine","7E1":"Transmission","760":"ABS","737":"Airbag","730":"Power steering","726":"Body control","720":"Instrument cluster","716":"Gateway","7D0":"Touchscreen","733":"Climate control","740":"Driver door","741":"Passenger door","727":"Audio","706":"Front camera","764":"Cruise radar"},
  toyota:{"7E0":"Engine","7E1":"Transmission","7E2":"Hybrid system","7B0":"ABS","780":"Airbag","7A1":"Power steering","7C0":"Instrument cluster","7C4":"Climate control"},
  subaru:{"7E0":"Engine","7E1":"Transmission","7B0":"ABS / VDC","780":"Airbag","746":"Power steering","787":"EyeSight camera"},
  hyundai:{"7E0":"Engine","7E1":"Transmission","7D1":"ABS","7D2":"Airbag","7D4":"Power steering","7C6":"Instrument cluster","7A0":"Body control","7B3":"Climate control","7C4":"Front camera","7E4":"High-voltage battery"},
  nissan:{"7E0":"Engine","7E1":"Transmission","740":"ABS","752":"Airbag","742":"Power steering","743":"Instrument cluster","745":"Body control","744":"Climate control"},
  vw:{"7E0":"Engine","7E1":"Transmission","713":"ABS","715":"Airbag","712":"Power steering","714":"Instrument cluster","70E":"Body control","710":"Gateway","746":"Climate control"},
  honda:{"10":"Engine","1D":"Transmission","1E":"Transmission","28":"ABS / VSA","53":"Airbag","30":"Power steering","60":"Instrument cluster","EF":"Gateway","B0":"Front radar","B5":"Front camera"},
  bmw:{"12":"Engine","18":"Transmission","29":"ABS / DSC","01":"Airbag","30":"Power steering","40":"Car access / body","60":"Instrument cluster","10":"Gateway","63":"Head unit","78":"Climate control"},
  other:{"7E0":"Engine","7E1":"Transmission"}
};
const GAP={nissan:0x20,vw:0x6A};   // these brands answer at a different offset for body modules (engine and transmission still use +8)
function brandOf(make,vin){ const m=String(make||"").toLowerCase(), v=String(vin||"").toUpperCase().slice(0,3);
  if(/ford|lincoln|mercury|mazda/.test(m)) return /mazda/.test(m)?"other":"ford"; if(/toyota|lexus|scion/.test(m)) return "toyota"; if(/subaru/.test(m)) return "subaru";
  if(/hyundai|kia|genesis/.test(m)) return "hyundai"; if(/nissan|infiniti/.test(m)) return "nissan"; if(/volks|audi|porsche|\bvw\b/.test(m)) return "vw"; if(/honda|acura/.test(m)) return "honda";
  if(/bmw|mini/.test(m)) return "bmw"; if(/tesla/.test(m)) return "tesla"; if(/chev|gmc|buick|cadillac/.test(m)) return "gm";
  if(!m){ if(/^(5YJ|7SA|LRW|XP7)/.test(v)) return "tesla"; if(/^(WBA|WBS|WBY|5UX|5UM|WMW)/.test(v)) return "bmw"; if(/^(JF1|JF2|4S3|4S4)/.test(v)) return "subaru"; if(/^(1FA|1FM|1FT|2FM|3FA|5LM|3LN)/.test(v)) return "ford"; if(/^(JHM|1HG|2HG|19X|5FN|19U)/.test(v)) return "honda"; if(/^(WVW|WAU|WP0|WP1|3VW|1VW)/.test(v)) return "vw"; }
  return "other"; }
const ascii=b=>b.filter(x=>x>31&&x<127).map(x=>String.fromCharCode(x)).join("").trim();

const PROTO={1:"SAE J1850 PWM",2:"SAE J1850 VPW",3:"ISO 9141-2",4:"ISO 14230 KWP",5:"ISO 14230 KWP",6:"CAN 11-bit 500k",7:"CAN 29-bit 500k",8:"CAN 11-bit 250k",9:"CAN 29-bit 250k",10:"J1939"};

class Scanner{
  constructor(port){ this.elm=new Elm(port); this.proto=0; this.adapter=""; this.volts=null; this.multi=true; this.pids=[]; }
  get can(){ return isCan(this.proto); }
  async base(){ for(const c of ["ATE0","ATL0","ATS0","ATH1","ATAL","ATAT1"]) await this.elm.cmd(c); }
  async readVolts(){ try{ const m=(await this.elm.cmd("ATRV")).join(" ").match(/(\d+\.?\d*)\s*V/i); this.volts=m?Number(m[1]):null; }catch(e){ if(this.elm.dead) throw e; } return this.volts; }
  // wake the adapter, find the car's protocol
  async connect(){
    try{ await this.elm.cmd("ATZ",4000); }catch(e){ if(this.elm.dead) throw e; await this.elm.cmd("ATZ",5000); }
    await this.base();
    this.adapter=(await this.elm.cmd("ATI")).join(" ").trim(); try{ const s=(await this.elm.cmd("STI",1500)).join(" "); if(s&&!/\?/.test(s)) this.adapter=s.trim(); }catch(e){ if(this.elm.dead) throw e; }
    await this.readVolts();
    await this.elm.cmd("ATSP0");
    let lines=[]; for(let i=0;i<2;i++){ try{ lines=await this.elm.cmd("0100",16000); }catch(e){ if(this.elm.dead) throw e; lines=[]; } if(lines.some(l=>/4100/.test(l.replace(/\s/g,"")))) break; }
    const p=(await this.elm.cmd("ATDPN")).join("").replace(/^A/i,"").trim(); this.proto=parseInt(p,16)||0;
    const ok=messages(lines,this.proto).some(m=>m.data[0]===0x41);
    if(!ok){ const e=new Error("The adapter is working, but the car didn't answer."); e.noCar=true; e.why=busProblem(lines); throw e; }
    await this.elm.cmd("ATSP"+hex(this.proto,1));   // stay on this protocol, so nothing searches again mid-scan
    return {adapter:this.adapter,protocol:PROTO[this.proto]||"Protocol "+this.proto,volts:this.volts};
  }
  async req(q,ms){ const lines=await this.elm.cmd(q,ms||6000); const want=(parseInt(q.slice(0,2),16)+0x40)&255; const all=messages(lines,this.proto);
    const r=all.filter(m=>m.data[0]===want).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0); r.neg=all.find(m=>m.data[0]===0x7F)||null; r.problem=busProblem(lines); r.lines=lines; return r; }
  async vin(){ let r=[]; try{ r=await this.req("0902",8000); }catch(e){ if(this.elm.dead) throw e; }
    if(!r.length) return ""; let b=[]; if(this.can) b=r[0].data.slice(3); else r.filter(m=>m.id===r[0].id&&m.data[1]===2).sort((x,y)=>x.data[2]-y.data[2]).forEach(m=>b.push(...m.data.slice(3)));
    const v=ascii(b).toUpperCase().replace(/[^A-Z0-9]/g,"").slice(-17); return v.length===17?v:""; }
  async codes(mode){ const r=await this.req(mode,10000); if(r.problem==="bus") throw new Error("The car's data line had an error while reading codes. Try again.");
    const seen={}, out=[]; r.forEach(m=>dtcList(m.data,this.can).forEach(c=>{ const k=m.id+c; if(!seen[k]){ seen[k]=1; out.push({code:c,ecu:m.id}); } })); out.answered=r.length>0; return out; }
  async ready(){ const r=await this.req("0101"); return r.length?readiness(r[0].data.slice(2)):null; }
  async freeze(){ const out={code:"",rows:[]}; let r=[]; try{ r=await this.req("020200"); }catch(e){ if(this.elm.dead) throw e; }
    if(!r.length||r[0].data.length<5||!(r[0].data[3]||r[0].data[4])) return null; out.code=dtc(r[0].data[3],r[0].data[4]);
    for(const p of ["0C","0D","04","05","0F","06","07","08","09","0B","10","11"]){ try{ const x=await this.req("02"+p+"00"); if(x.length){ const v=pidValue(p,x[0].data.slice(3)); if(v!==null) out.rows.push([PIDS[p][0],v,PIDS[p][1]]); } }catch(e){ if(this.elm.dead) throw e; } }
    return out; }
  // everything on the Codes tab
  async full(step){ const S=step||(()=>{}), o={}; S("Reading the VIN"); o.vin=await this.vin(); S("Checking the warning light and readiness"); o.ready=await this.ready();
    S("Reading stored codes"); o.stored=await this.codes("03"); S("Reading pending codes"); o.pending=await this.codes("07"); S("Reading permanent codes"); try{ o.permanent=await this.codes("0A"); }catch(e){ if(this.elm.dead) throw e; o.permanent=[]; }
    if(o.stored.length){ S("Reading freeze frame"); o.freeze=await this.freeze(); } else o.freeze=null;
    // the car says it has codes but none came back: never report that as clean
    o.incomplete=!o.stored.answered||!!(o.ready&&o.ready.count>0&&!o.stored.length); return o; }
  async one(p){ const r=await this.req("01"+p); return r.length?pidValue(p,r[0].data.slice(2)):null; }
  async clearEngineCodes(){
    const rpm=await this.one("0C"); if(rpm===null) throw new Error("Couldn't check the engine speed, so nothing was cleared."); if(rpm>0) throw new Error("Turn the engine off and leave the ignition on, then clear.");
    const r=await this.req("04",10000); if(!r.length) throw new Error(r.neg?"The car refused to clear. Ignition on, engine off, then try again.":"The car didn't confirm the clear. Read the codes again to check."); return true; }
  async supported(){ const has=[]; for(const b of ["00","20","40"]){ const r=await this.req("01"+b); if(!r.length) break; const base=parseInt(b,16); let more=false;
      r.forEach((m,mi)=>{ const d=m.data.slice(2,6); for(let i=0;i<32;i++) if(d[i>>3]&(128>>(i&7))){ const p=hex(base+i+1); if(i===31) more=true; else if(PIDS[p]&&!has.includes(p)) has.push(p); } });
      if(!more) break; }
    this.pids=[...PID_FIRST.filter(p=>has.includes(p)),...has.filter(p=>!PID_FIRST.includes(p))]; return this.pids; }
  // read several values; on CAN up to six go in one question, which is much faster
  async live(pids){ const out={};
    for(let i=0;i<pids.length;){ const g=this.can&&this.multi?pids.slice(i,i+6):[pids[i]];
      const r=await this.req("01"+g.join("")), first=r[0]; let got=0;
      r.forEach(m=>{ const d=m.data; for(let k=1;k<d.length;){ const p=hex(d[k]), def=PIDS[p]; if(!def||!g.includes(p)||k+def[2]>=d.length+0&&k+def[2]>d.length-1) break; if(!(p in out)){ out[p]=pidValue(p,d.slice(k+1,k+1+def[2])); got++; } k+=1+def[2]; } });
      if(!got&&g.length>1){ this.multi=false; continue; }   // this car takes one at a time
      i+=g.length; }
    return out; }

  /* ---- every module: read only (tester present, read codes, read name and part number) ---- */
  async restore(){ await this.elm.cmd("ATD"); await this.base(); await this.elm.cmd("ATSP"+hex(this.proto,1)); }
  async modules(make,vin,on,stop){
    if(!this.can) throw new Error("This car is too old for the module scan (it doesn't use CAN). ABS and airbag need the XTool.");
    const speed=await this.one("0D"); if(speed>0) throw new Error("The car is moving. Park it before scanning modules.");
    const brand=brandOf(make,vin), names=MOD[brand]||MOD.other, found=[], wide=is29(this.proto), bmw=brand==="bmw"&&!wide, E=this.elm, stopped=()=>!!(stop&&stop());
    try{
      // 1. who's there?
      let todo=[];
      if(bmw) for(const a of [...new Set([...Object.keys(names),..."02 03 0D 16 1C 20 21 22 2A 36 37 44 54 56 5D 5E 5F 61 6D 72 73 A0".split(" ")])]) todo.push({req:a,res:"6"+a,tag:a});
      else if(wide) for(let a=0;a<256;a++) if(a!==0xF1) todo.push({req:"DA"+hex(a)+"F1",res:"18DAF1"+hex(a),tag:hex(a)});
      if(!bmw&&!wide){
        const gap=GAP[brand]; if(gap) Object.keys(names).filter(a=>!/^7E/.test(a)).forEach(a=>todo.push({req:a,res:hex(parseInt(a,16)+gap,3),tag:a}));
        // Skip addresses that modules answer on, so we never talk over one. Nissan and VW/Porsche use their known list only.
        for(let a=0x700;a<0x7F0;a++) if(!(a&8)&&a!==0x7DF&&(!gap||a>=0x7E0)) todo.push({req:hex(a,3),res:hex(a+8,3),tag:hex(a,3)});
      }
      const known=t=>names[t.tag]?0:1; todo.sort((x,y)=>known(x)-known(y));
      await E.cmd("ATAT0"); await E.cmd("ATST14");   // 80 ms is plenty for "are you there"
      if(wide){ await E.cmd("ATCP18"); await E.cmd("ATCF18DAF100"); await E.cmd("ATCM1FFFFF00"); }
      else if(bmw){ await E.cmd("ATSH6F1"); await E.cmd("ATCF600"); await E.cmd("ATCM700"); }
      else { await E.cmd("ATCF700"); await E.cmd("ATCM700"); }
      const live=[];
      for(let i=0;i<todo.length&&!stopped();i++){ const t=todo[i]; on&&on({phase:"find",done:i,total:todo.length,found:live.length});
        await E.cmd(bmw?"ATCEA"+t.req:"ATSH"+t.req); const ls=await E.cmd("3E00",3000);
        if(bmw?ls.some(l=>{ const s=l.replace(/\s/g,"").toUpperCase(); return s.startsWith(t.res)&&/(7E00|7F3E)/.test(s.slice(3)); }):messages(ls,this.proto).some(m=>m.id===t.res&&(m.data[0]===0x7E||(m.data[0]===0x7F&&m.data[1]===0x3E)))) live.push(t); }
      // 2. ask each one for its codes and who it is
      await E.cmd("ATAT1"); await E.cmd("ATST96");
      for(let i=0;i<live.length&&!stopped();i++){ const t=live[i]; on&&on({phase:"read",done:i,total:live.length,found:live.length});
        if(bmw){ await E.cmd("ATCEA"+t.req); await E.cmd("ATFCSH6F1"); await E.cmd("ATFCSD"+t.req+"300000"); }
        else { await E.cmd("ATSH"+t.req); await E.cmd("ATFCSH"+(wide?"18":"")+t.req); await E.cmd("ATFCSD300000"); }
        await E.cmd("ATFCSM1"); await E.cmd("ATCRA"+t.res);
        const ask=async q=>{ for(let k=0;k<2;k++){ let ls=await E.cmd(q,9000);
            if(bmw) ls=ls.map(l=>{ const s=l.replace(/\s/g,""); return s.slice(3,5).toUpperCase()==="F1"?s.slice(0,3)+s.slice(5):l; });   // drop BMW's extra address byte
            const ms=messages(ls,this.proto).filter(m=>m.id===t.res), good=ms.find(m=>m.data[0]===((parseInt(q.slice(0,2),16)+0x40)&255)); if(good) return {data:good.data};
            const nr=ms.find(m=>m.data[0]===0x7F); if(nr&&nr.data[2]===0x78){ await sleep(300); continue; } return {nrc:nr?nr.data[2]:null}; } return {nrc:0x78}; };
        const mod={addr:t.tag,name:names[t.tag]||"",codes:[],read:false,part:"",label:""};
        try{
          let r=await ask("19020D"); if(!r.data&&r.nrc===0x31) r=await ask("1902FF");
          if(r.data){ mod.codes=udsCodes(r.data); mod.read=true; }
          else if(r.nrc===0x11||r.nrc===0x12||r.nrc===0x7F){ const k=await ask("1802FF00"); if(k.data){ mod.codes=kwpCodes(k.data); mod.read=true; } }
          const n=await ask("22F197"); if(n.data) mod.label=ascii(n.data.slice(3)).slice(0,40);
          const p=await ask("22F187"); if(p.data) mod.part=ascii(p.data.slice(3)).slice(0,40);
        }catch(e){ if(E.dead) throw e; }
        found.push(mod);
      }
    } finally { if(!E.dead) await this.restore(); }
    found.stopped=stopped(); return found;
  }
}

/* ---------- practice car: a pretend adapter, so the team can learn the screens and the tests can run ---------- */
class PracticePort{
  constructor(o){ o=o||{}; this.o=Object.assign({proto:6,delay:12,chunk:20,brand:"subaru",running:true},o); this.cleared=false; this.t0=Date.now(); this.sh=""; this.cea=""; this.cra=""; this.fcset=false; this.sent=[]; this.speed=o.speed||0; }
  onData(f){ this.f=f; } close(){ this.closed=true; }
  async write(s){ const c=s.trim().toUpperCase().replace(/\s/g,""); if(!c) return; this.sent.push(c); const out=this.answer(c); await sleep(this.o.delay); const txt=(out||"OK")+"\r\r>"; for(let i=0;i<txt.length;i+=this.o.chunk) this.f(txt.slice(i,i+this.o.chunk)); }
  frames(id,d){ if(!isCan(this.o.proto)){ const h="48 6B "+id.slice(-2).padStart(2,"1"); return [(h+" "+d.map(x=>hex(x)).join(" ")+" 00").replace(/\s/g,"")]; }
    const pad=a=>{ a=a.slice(); while(a.length<8) a.push(0); return id+a.map(x=>hex(x)).join(""); };
    if(d.length<8) return [pad([d.length,...d])]; const L=[pad([0x10|(d.length>>8),d.length&255,...d.slice(0,6)])]; let n=1; for(let i=6;i<d.length;i+=7) L.push(pad([0x20|(n++&15),...d.slice(i,i+7)])); return L; }
  val(p){ const t=(Date.now()-this.t0)/1000, run=this.o.running, s=Math.sin, rpm=run?Math.round((760+30*s(t*1.7)+15*s(t*5))*4):0;
    return {"01":this.cleared?[0,7,0x65,0x65]:[0x82,7,0x65,4],"04":[run?70+Math.round(5*s(t)):0],"05":[run?130:60],"06":[128+Math.round(6+5*s(t*2.2))],"07":[this.cleared?128:150],"0B":[run?36:100],"0C":[rpm>>8,rpm&255],"0D":[this.speed],"0E":[150+Math.round(4*s(t*3))],"0F":[72],"10":[1,Math.round(70+20*s(t*1.3))],"11":[36],"15":[Math.round(130+10*s(t)),255],"2F":[140],"42":[run?0x36:0x30,0xB0]}[p]; }
  answer(c){
    if(/^(AT|ST)/.test(c)){ if(c==="ATZ") return "ELM327 v1.5"; if(c==="ATI") return "ELM327 v1.5"; if(c==="STI") return "Practice adapter"; if(c==="ATRV") return this.o.running?"14.1V":"12.4V"; if(c==="ATDPN") return "A"+hex(this.o.proto,1);
      if(c==="ATD"){ this.sh=this.cea=this.cra=""; this.fcset=false; } if(/^ATSH/.test(c)) this.sh=c.slice(4); if(/^ATCEA/.test(c)) this.cea=c.slice(5); if(/^ATCRA/.test(c)) this.cra=c.slice(5); if(/^ATFCSM1/.test(c)) this.fcset=true; return "OK"; }
    const b=(c.match(/../g)||[]).map(x=>parseInt(x,16)), P=this.o.proto, can=isCan(P), w29=is29(P), E=w29?"18DAF110":can?"7E8":"10", say=(...d)=>this.frames(E,d).join("\r");
    if(this.sh) return this.module(b);
    if(this.o.dead) return "SEARCHING...\rUNABLE TO CONNECT";
    if(b[0]===1){
      if(b[1]===0) return (c==="0100"&&!this.woke?(this.woke=true,"SEARCHING...\r"):"")+say(0x41,0,0x9E,0x3F,0x88,1)+(can?"\r"+this.frames(w29?"18DAF118":"7E9",[0x41,0,0x98,0x18,0,1]).join("\r"):"");
      if(b[1]===0x20) return say(0x41,0x20,0,2,0,1); if(b[1]===0x40) return say(0x41,0x40,0x40,0,0,0);
      if(b.length>2&&(!can||this.o.single)) return "NO DATA";
      const d=[0x41]; b.slice(1).forEach(p=>{ const v=this.val(hex(p)); if(v) d.push(p,...v); }); return d.length>1?say(...d):"NO DATA"; }
    const S=this.cleared?[]:[[0x01,0x71],[0x04,0x56]];
    if(b[0]===3) return can?say(0x43,S.length,...S.flat()):say(0x43,...S.flat(),...Array(6-S.length*2).fill(0));
    if(b[0]===7) return can?say(0x47,this.cleared?0:1,...(this.cleared?[]:[0x03,0x01])):say(0x47,0,0,0,0,0,0);
    if(b[0]===0x0A) return can?say(0x4A,1,0x01,0x71):"NO DATA";
    if(b[0]===4){ if(this.o.refuse) return say(0x7F,4,0x22); this.cleared=true; return say(0x44); }
    if(b[0]===2){ if(this.cleared) return "NO DATA"; if(b[1]===2) return say(0x42,2,0,0x01,0x71); const v={"0C":[0x0C,0x1C],"0D":[0],"04":[72],"05":[128],"0F":[70],"06":[152],"07":[156],"0B":[37],"10":[1,60],"11":[36]}[hex(b[1])]; return v?say(0x42,b[1],0,...v):"NO DATA"; }
    if(b[0]===9&&b[1]===2){ const v=[...(this.o.vin||"JF1VA1C60G9800001")].map(x=>x.charCodeAt(0)); if(can) return say(0x49,2,1,...v); const p=[0,0,0,...v], L=[]; for(let i=0;i<5;i++) L.push(...this.frames(E,[0x49,2,i+1,...p.slice(i*4,i*4+4)])); return L.join("\r"); }
    return "NO DATA"; }
  // pretend ABS, airbag and other modules
  module(b){ const w29=is29(this.o.proto), bm=this.o.brand==="bmw", key=bm?this.cea:w29?this.sh.slice(2,4):this.sh, gap={nissan:0x20,vw:0x6A}[this.o.brand]||8;
    const T={subaru:{"7E0":[[0x01,0x71,0,0x2F]],"7B0":[[0x40,0x35,0x13,0x2F],[0x40,0x99,0,0x50]],"780":[[0x90,0x01,0x1A,0x28]],"746":[],"787":null},honda:{"10":[],"28":[[0x40,0x35,0,0x2F]],"53":[]},vw:{"7E0":[],"713":[[0x40,0x35,0x13,9]],"715":[]},bmw:{"12":[],"29":[[0x5D,0x90,0,0x2F],[0x5D,0x91,0,0x28]]}}[this.o.brand]||{};
    if(!(key in T)) return "NO DATA"; const res=bm?"6"+key:w29?"18DAF1"+key:hex(parseInt(key,16)+(gap!==8&&!/^7E/.test(key)?gap:8),3);
    if(this.cra&&this.cra!==res) return "NO DATA"; const fr=d=>{ if(!bm){ if(d.length>7&&!this.fcset) return this.frames(res,d)[0]; return this.frames(res,d).join("\r"); }
      const pad=a=>{ a=a.slice(); while(a.length<8) a.push(0xFF); return res+a.map(x=>hex(x)).join(""); }; if(d.length<7) return pad([0xF1,d.length,...d]); const L=[pad([0xF1,0x10,d.length,...d.slice(0,5)])]; let n=1; for(let i=5;i<d.length;i+=6) L.push(pad([0xF1,0x20|n++,...d.slice(i,i+6)])); return L.join("\r"); };
    if(b[0]===0x3E) return fr([0x7E,0]); if(b[0]===0x19){ if(T[key]===null) return fr([0x7F,0x19,0x11]); return fr([0x59,2,0xFF,...T[key].flat()]); }
    if(b[0]===0x22&&b[2]===0x97) return key==="7B0"?fr([0x62,0xF1,0x97,...[..."VDC UNIT"].map(x=>x.charCodeAt(0))]):fr([0x7F,0x22,0x31]); return fr([0x7F,b[0],0x11]); }
}
root.OBDCore={Elm,Scanner,PracticePort,PIDS,messages,dtc,udsCodes,readiness,brandOf,pidValue,FTB,hex};
})(typeof window!=="undefined"?window:globalThis);
