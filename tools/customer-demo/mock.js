/* Customer page design demo: made-up customer and car, nothing is sent or saved. Replaces the database client. */
(()=>{
  window.__CITEA_V2=true;
  if(!/^#w=/.test(location.hash)) location.hash="#w=demo-sample-customer-000000";
  const KEY="citea-cdemo", SC=["estimate","updated","repair","ready","picked"], LBL={estimate:"Estimate",updated:"Updated estimate",repair:"In repair",ready:"Ready to pay",picked:"Picked up"};
  let sc="estimate"; try{ const v=sessionStorage.getItem(KEY); if(SC.includes(v)) sc=v; }catch(e){}
  const now=Date.now(), H=3600000, ph=(t,c)=>"data:image/svg+xml,"+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${c}"/><text x="200" y="158" font-family="Arial" font-size="20" fill="#5E6166" text-anchor="middle">${t}</text></svg>`);
  const A={key:"a1",title:"Front brake pads and rotors",notes:"Front pads are at 2 mm and the rotors are scored.",labor:[{id:"a1",desc:"Replace front brake pads and rotors",flat:false,hours:1.5,amount:298.5}],parts:[{qty:1,desc:"Front brake pads, ceramic",price:68.75,amount:68.75},{qty:2,desc:"Front brake rotor",price:86.25,amount:172.5}],tax:20.2,total:559.95,discounts:[]};
  const B={key:"b1",title:"Oil and filter service",labor:[{id:"b1",desc:"Oil and filter change",flat:true,hours:1,amount:129}],parts:[],tax:0,total:129,discounts:[]};
  const C={key:"c1",title:"Replace serpentine belt",notes:"The belt is cracked. We found it during the inspection.",labor:[{id:"c1",desc:"Replace serpentine belt",flat:false,hours:0.8,amount:159.2}],parts:[{qty:1,desc:"Serpentine belt",price:48.75,amount:48.75}],tax:4.08,total:212.03,discounts:[]};
  const F={fee:true,key:"fees",title:"Shop supplies & hazardous waste",labor:[{id:"fee-supplies",desc:"Shop supplies",flat:true,hours:0,amount:14},{id:"fee-hazmat",desc:"Hazardous waste disposal",flat:true,hours:0,amount:9}],parts:[],tax:0,total:23,discounts:[]};
  const snap=(jobs,status)=>({first:"Jamie",customer:"Jamie Carter",vehicle:"2019 Honda Accord",year:"2019",make:"Honda",model:"Accord",engine:"1.5L 4-cyl",vin:"1HGCV1F30KA000101",mileage:"61,240",date:new Date().toLocaleDateString("en-CA"),wo_date:new Date().toLocaleDateString("en-CA"),number:1001,status,tax_rate:0.08375,whole_discount:0,whole_discounts:[],jobs,total:Math.round(jobs.reduce((t,j)=>t+j.total,0)*100)/100,advisor:"Citea Motors"});
  const insp={items:{oil:{r:"ok"},coolant:{r:"ok"},brakefl:{r:"watch",f:"Fluid is dark. Flush at the next service."},fbrake:{r:"repair",f:"Pads at 2 mm, rotors scored."},rbrake:{r:"ok",f:"6 mm left."},tires:{r:"ok"},tpress:{r:"ok"},belts:{r:"repair",f:"Serpentine belt is cracked."},battery:{r:"ok"}},no_drive:false,odo:"61240"};
  const pay={zelle_to:"(702) 907-2107",snap_url:null,affirm_url:null,card_url:null,cash_discount_pct:0};
  const base={sms_ok:true,photos:[],promised:"",payments:[],pay,prior_ok:[],last_decision:null,approval:null,job_work:{},done_lines:{},crew:[],updated_at:new Date(now-12*60000).toISOString()};
  const build=()=>{
    if(sc==="estimate") return {...base,stage:"estimate",status:"estimate",snapshot:snap([A,B,F],"estimate"),doc_hash:"e1"};
    if(sc==="updated") return {...base,stage:"estimate",status:"in_progress",snapshot:snap([A,B,C,F],"estimate"),doc_hash:"e2",prior_ok:["a1","b1"],last_decision:{status:"approved",at:new Date(now-20*H).toISOString(),total:711.95}};
    const appr={status:"approved",at:new Date(now-20*H).toISOString(),total:711.95,signer:"Jamie Carter",approved_jobs:["a1","b1","fees"],declined_jobs:[]};
    const work={...base,snapshot:snap([A,B,F],"in_progress"),doc_hash:"r1",approval:appr,started_ms:now-3*H,crew:["Kevin"],inspection:insp,pre:{drivable:"yes",at:now-22*H,items:{}},tech_notes:"Rear brakes have about 6 mm left and are fine for now. Brake fluid is dark, so plan a flush at the next service.",
      photos:[ph("Sample photo: front brakes","#E3E4E6"),ph("Sample photo: worn pad","#EEEFF0"),ph("Sample photo: new rotor","#E3E4E6")]};
    if(sc==="repair") return {...work,stage:"repair",status:"in_progress",job_work:{a1:{started:now-70*60000,last:now-70*60000,active:true},b1:{started:now-3*H,last:now-3*H,active:false}},done_lines:{b1:true}};
    const done={...work,done_lines:{a1:true,b1:true},job_work:{a1:{started:now-5*H,active:false},b1:{started:now-6*H,active:false}},completed_at:now-H};
    if(sc==="ready") return {...done,stage:"invoice",status:"completed",snapshot:snap([A,B,F],"completed"),payments:[{amount:200,fee:0,discount:0,surcharge:0,method:"card",kind:"deposit",at:new Date(now-19*H).toISOString()}]};
    return {...done,stage:"invoice",status:"picked_up",snapshot:snap([A,B,F],"picked_up"),payments:[{amount:200,fee:0,discount:0,surcharge:0,method:"card",kind:"deposit",at:new Date(now-19*H).toISOString()},{amount:511.95,fee:0,discount:0,surcharge:0,method:"card",kind:"payment",at:new Date(now-30*60000).toISOString()}]};
  };
  const set=v=>{ sc=v; try{ sessionStorage.setItem(KEY,v); }catch(e){} };
  window.supabase={createClient:()=>({rpc:async(name)=>{ await new Promise(r=>setTimeout(r,180));
    if(name==="get_work_status") return {data:build(),error:null};
    if(name==="decide_work"){ set("repair"); paint(); return {data:{ok:true,status:"approved"},error:null}; }
    return {data:{ok:true},error:null}; }})};
  let bar=null; const paint=()=>{ if(bar) bar.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.sc===sc?"true":"false")); };
  document.addEventListener("DOMContentLoaded",()=>{ bar=document.createElement("div"); bar.className="cdemo";
    bar.innerHTML='<span>Design demo. Sample customer, nothing is sent.</span><div>'+SC.map(k=>`<button type="button" data-sc="${k}">${LBL[k]}</button>`).join("")+"</div>";
    document.body.insertBefore(bar,document.body.firstChild); paint();
    bar.onclick=e=>{ const b=e.target.closest("button"); if(!b) return; set(b.dataset.sc); location.reload(); }; });
})();
