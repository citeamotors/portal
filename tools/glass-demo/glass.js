/* Liquid Glass theme switch (demo). Adds html.lg before the page draws, puts an on/off switch in
   Settings > Appearance, and moves a soft highlight with the finger or mouse over glass you touch.
   Saved on this device only, like Light / Dark. */
(()=>{
  const KEY="citealg-glass";
  const get=()=>{ try{ return localStorage.getItem(KEY)!=="off"; }catch(e){ return true; } };
  const set=on=>{ try{ localStorage.setItem(KEY,on?"on":"off"); }catch(e){} document.documentElement.classList.toggle("lg",on); };
  document.documentElement.classList.toggle("lg",get());

  // the switch, added to the Appearance card whenever Settings is drawn
  const addSwitch=()=>{
    const pick=document.querySelector("#view .theme-pick"); if(!pick||pick.parentNode.querySelector(".lg-set")) return;
    const on=get(), row=document.createElement("div"); row.className="lg-set";
    row.innerHTML='<div class="t"><b id="lgLbl">Liquid Glass</b><span>Frosted glass menus, cards and buttons. Works with Light, Dark and Match device.</span></div>'
      +'<button class="lg-sw" type="button" role="switch" aria-labelledby="lgLbl" aria-checked="'+on+'"></button>';
    pick.after(row);
    const sw=row.querySelector(".lg-sw");
    sw.onclick=()=>{ const v=sw.getAttribute("aria-checked")!=="true"; sw.setAttribute("aria-checked",String(v)); set(v); };
  };
  const start=()=>{ const v=document.getElementById("view"); if(!v) return setTimeout(start,200);
    new MutationObserver(()=>{ clearTimeout(addSwitch.t); addSwitch.t=setTimeout(addSwitch,20); }).observe(v,{childList:true,subtree:true}); addSwitch(); };
  document.readyState==="loading"?document.addEventListener("DOMContentLoaded",start):start();

  // moving light
  const SEL=".btn";
  let el=null, raf=0, ev=null;
  const paint=()=>{ raf=0; if(!el||!ev) return; const r=el.getBoundingClientRect(); el.style.setProperty("--lx",(ev.clientX-r.left)+"px"); el.style.setProperty("--ly",(ev.clientY-r.top)+"px"); };
  document.addEventListener("pointermove",e=>{ if(!document.documentElement.classList.contains("lg")) return;
    const t=e.target.closest&&e.target.closest(SEL);
    if(t!==el){ if(el){ el.style.removeProperty("--lx"); el.style.removeProperty("--ly"); } el=t; }
    if(!el) return; ev=e; if(!raf) raf=requestAnimationFrame(paint); },{passive:true});
  document.addEventListener("pointerleave",()=>{ if(el){ el.style.removeProperty("--lx"); el.style.removeProperty("--ly"); el=null; } });
})();
