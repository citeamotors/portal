// Run: node tools/obd/test.js   Checks the scanner engine against pretend cars (no adapter needed).
require("../../site/m/obd/obd-core.js"); const C=globalThis.OBDCore, A=require("assert"); let n=0;
const t=async(name,f)=>{ await f(); n++; console.log("ok  "+name); }, mk=async o=>{ const p=new C.PracticePort({delay:0,chunk:7,...o}), s=new C.Scanner(p); await s.connect(); return {p,s}; };
(async()=>{
  await t("code letters and digits",()=>{ A.equal(C.dtc(0x01,0x71),"P0171"); A.equal(C.dtc(0x40,0x35),"C0035"); A.equal(C.dtc(0x90,0x01),"B1001"); A.equal(C.dtc(0xC1,0x00),"U0100"); A.equal(C.dtc(0x21,0x87),"P2187"); });
  await t("known values",()=>{ A.equal(C.pidValue("0C",[0x1A,0xF8]),1726); A.equal(C.pidValue("05",[0x7B]),181); A.equal(C.pidValue("07",[110]),-14.1); A.equal(C.pidValue("10",[1,0]),2.56); A.equal(C.pidValue("24",[0x80,0,0,0]),1); A.equal(C.pidValue("0D",[100]),62); });
  await t("multi-frame answers from two modules mixed together",()=>{ const m=C.messages(["7E8100A430401710","7E9037F0322","7E8100A430401710172","7E9024300","7E82101740300000000"],6); A.deepEqual(m.find(x=>x.id==="7E8").data,[0x43,4,1,0x71,1,0x72,1,0x74,3,0]); });
  await t("a dropped frame is thrown away, not guessed",()=>A.equal(C.messages(["7E8101443080171","7E8220000000000000 "],6).length,0));
  await t("readiness bits",()=>{ const r=C.readiness([0x83,7,0x65,4]); A(r.mil); A.equal(r.count,3); A.deepEqual(r.monitors.filter(x=>!x[1]).map(x=>x[0]),["EVAP"]); });
  for(const proto of [6,7,3]) await t("full scan, protocol "+proto,async()=>{ const {s}=await mk({proto}), r=await s.full(); A.equal(r.vin,"JF1VA1C60G9800001"); A.deepEqual(r.stored.map(x=>x.code),["P0171","P0456"]); if(proto!==3) A.deepEqual(r.pending.map(x=>x.code),["P0301"]); A.equal(r.freeze.code,"P0171"); A(r.freeze.rows.length>8); A.equal(r.incomplete,false); });
  await t("codes promised but missing is flagged, not called clean",async()=>{ const {s,p}=await mk(); const a=p.answer.bind(p); p.answer=c=>c==="03"?"NO DATA":a(c); A.equal((await s.full()).incomplete,true); });
  await t("live data, six at a time",async()=>{ const {s,p}=await mk(); const l=await s.supported(); A(l.includes("0C")&&l.includes("42")&&l.includes("2F")); const v=await s.live(l); l.forEach(k=>A.notEqual(v[k],undefined,k)); A(v["0C"]>600&&v["0C"]<900); A(p.sent.some(x=>x.length===14)); });
  await t("live data, car that only takes one at a time",async()=>{ const {s}=await mk({single:true}); const l=await s.supported(), v=await s.live(l); A.equal(Object.keys(v).length,l.length); A.equal(s.multi,false); });
  await t("clear is blocked with the engine running",async()=>{ const {s,p}=await mk(); await A.rejects(s.clearEngineCodes(),/engine off/); A(!p.sent.includes("04")); });
  await t("clear works with the engine off",async()=>{ const {s}=await mk({running:false}); await s.clearEngineCodes(); const r=await s.full(); A.equal(r.stored.length,0); A.deepEqual(r.permanent.map(x=>x.code),["P0171"]); });
  await t("car refusing to clear is reported",async()=>{ const {s}=await mk({running:false,refuse:true}); await A.rejects(s.clearEngineCodes(),/refused/); });
  for(const [brand,make,proto,addr,code] of [["subaru","Subaru",6,"7B0","C0035"],["honda","Honda",7,"28","C0035"],["vw","Porsche",6,"713","C0035"],["bmw","BMW",6,"29","C1D90"]])
    await t("module scan, "+make,async()=>{ const {s,p}=await mk({brand,proto,running:false}); const m=await s.modules(make,""), x=m.find(y=>y.addr===addr); A(x,"found "+m.map(y=>y.addr)); A(x.read); A.equal(x.codes[0].code,code); A(!x.codes.some(c=>c.code==="C0099"),"untested code hidden");
      const sent=p.sent.filter(c=>!/^(AT|ST)/.test(c)); A(sent.every(c=>/^(0[1-9A]|3E00|1902|1802|22F1)/.test(c)&&c!=="04"),"read only"); A((await s.full()).stored.length===2,"normal reading works again"); });
  await t("module with no code service says so",async()=>{ const {s}=await mk({running:false}); const m=(await s.modules("Subaru","")).find(x=>x.addr==="787"); A.equal(m.read,false); });
  await t("module scan refuses a moving car",async()=>{ const {s}=await mk({speed:40}); await A.rejects(s.modules("Subaru",""),/moving/); });
  await t("module scan can be stopped",async()=>{ const {s}=await mk({running:false}); let k=0; const m=await s.modules("Subaru","",()=>k++,()=>k>5); A(m.stopped); A.equal((await s.full()).stored.length,2); });
  await t("no car on the other end",async()=>{ await A.rejects(mk({dead:true}),e=>e.noCar&&e.why==="unable"); });
  await t("unplugged mid-command",async()=>{ const {s,p}=await mk(); p.write=async()=>{}; setTimeout(()=>s.elm.drop(),20); await A.rejects(s.codes("03"),/disconnected/); });
  await t("causes list: every pattern is valid and key codes land on the right entry",()=>{ const d=JSON.parse(require("fs").readFileSync(__dirname+"/../../site/m/obd/causes.json","utf8")), f=c=>(d.rules.find(r=>new RegExp(r[0]).test(c))||[])[1]||"";
    for(const r of [...d.rules,...d.words]){ new RegExp(r[0]); A(r[1]&&r[2].length&&r[3].length,r[0]); }
    for(const [c,w] of [["P0171","lean"],["P0175","rich"],["P0303","one cylinder"],["P0420","Catalytic"],["P0456","EVAP"],["P0128","warming"],["P0135","heater"],["P0131","signal"],["P0011","valve timing"],["P0700","Transmission computer"],["U0100","Lost communication"],["P0299","boost"]]) A(f(c).includes(w),c+" -> "+f(c));
    A.equal(f("C0035"),"","brand-specific codes get no code-based causes"); });
  console.log(n+" checks passed");
})().catch(e=>{ console.error("FAILED",e); process.exit(1); });
