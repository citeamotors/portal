/* Design demo motion: the red bar follows you in the menu; the board deals its cards and counts its numbers
   the first time you land on it; the work order status wipes to the current step. Never on background refresh. */
(()=>{
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const rib=document.createElement("div"); rib.className="demo-ribbon"; rib.innerHTML="<i></i>Design demo · sample data, nothing is saved";
  document.addEventListener("DOMContentLoaded",()=>{ document.body.appendChild(rib); setTimeout(()=>rib.classList.add("gone"),7000); });
  // menu bar
  let bar=null;
  const moveBar=()=>{ const nav=document.querySelector(".sidebar .nav"); if(!nav) return; const on=nav.querySelector("button.on");
    if(!bar||!nav.contains(bar)){ bar=document.createElement("i"); bar.className="nav-bar"; nav.appendChild(bar); }
    if(!on){ bar.style.opacity="0"; return; } bar.style.opacity="1"; bar.style.setProperty("--y",on.offsetTop+"px"); bar.style.height=on.offsetHeight+"px"; };
  // count numbers up
  const countUp=root=>{ if(reduce.matches) return; root.querySelectorAll(".stat b").forEach(el=>{ const t=el.textContent.trim(); const m=t.match(/^(\$?)([\d,]+(?:\.\d+)?)(.*)$/); if(!m) return;
      const end=parseFloat(m[2].replace(/,/g,"")), dec=(m[2].split(".")[1]||"").length; if(!(end>0)) return; const t0=performance.now(), D=700;
      const step=now=>{ const p=Math.min(1,(now-t0)/D), e=1-Math.pow(1-p,4), v=end*e; el.textContent=m[1]+v.toLocaleString(undefined,{minimumFractionDigits:dec,maximumFractionDigits:dec})+m[3]; if(p<1) requestAnimationFrame(step); else el.textContent=t; };
      requestAnimationFrame(step); }); };
  // deal the board's cards once per visit
  const deal=v=>{ const cols=v.querySelectorAll(".kanban>.kcol"); if(!cols.length) return; cols.forEach((c,ci)=>{ c.style.setProperty("--c",Math.min(ci,6)); const h=c.querySelector(".khead"); if(h) h.style.setProperty("--c",Math.min(ci,6));
      c.querySelectorAll(".wocard").forEach((w,k)=>w.style.setProperty("--k",Math.min(k,8))); });
    document.documentElement.classList.add("d-deal"); clearTimeout(deal.t); deal.t=setTimeout(()=>document.documentElement.classList.remove("d-deal"),1400); };
  let lastRoute=null;
  const onChange=()=>{ moveBar(); const v=document.getElementById("view"); if(!v) return; const r=location.hash.split("/")[0];
    if(r!==lastRoute){ lastRoute=r; requestAnimationFrame(()=>{ deal(v); countUp(v); const st=v.querySelector(".stepper"); if(st){ st.classList.remove("d-wipe"); void st.offsetWidth; st.classList.add("d-wipe"); } }); } };
  window.addEventListener("hashchange",onChange);
  new MutationObserver(()=>{ clearTimeout(onChange.t); onChange.t=setTimeout(moveBar,30); }).observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:["class"]});
  window.addEventListener("resize",moveBar);
  setInterval(()=>{ const r=location.hash.split("/")[0]; if(r!==lastRoute) onChange(); },400);
})();
