/* UAT Luxury Crystal runtime. All effects default OFF and never alter image assets. */
const DEFAULTS={enabled:false,aurora:false,luckyAura:false,sparkle:false,selectedGlow:false,touchRipple:false,buttonShine:false,stepMotion:false};
const CLASS_MAP={aurora:"lcfx-aurora",luckyAura:"lcfx-lucky-aura",sparkle:"lcfx-sparkle",selectedGlow:"lcfx-selected-glow",buttonShine:"lcfx-button-shine",stepMotion:"lcfx-step-motion"};
let config={...DEFAULTS};
function apply(){
 const active=!!config.enabled&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 Object.entries(CLASS_MAP).forEach(([key,cls])=>document.body.classList.toggle(cls,active&&!!config[key]));
}
function mount(){
 if(!document.getElementById("luckyLuxuryCrystalLayer")){
  const layer=document.createElement("div");layer.id="luckyLuxuryCrystalLayer";layer.setAttribute("aria-hidden","true");document.body.appendChild(layer);
 }
 apply();
}
async function load(){
 try{const r=await fetch("/api/settings",{cache:"no-store"});if(!r.ok)return;const s=await r.json();config={...DEFAULTS,...(s.luxuryCrystalEffects||{})};}
 catch(e){console.info("[Luxury Crystal] Settings unavailable; effects remain off.");}
 mount();
}
document.addEventListener("DOMContentLoaded",load,{once:true});
window.addEventListener("storage",e=>{if(e.key==="lucky_colorstone_settings")load();});
window.addEventListener("storage_sync",load);
document.addEventListener("click",event=>{
 if(!config.enabled||!config.touchRipple||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const target=event.target.closest("button,.stone-card,.charm-card,[data-stone-id]");
 if(!target||target.matches(":disabled"))return;
 const rect=target.getBoundingClientRect();const dot=document.createElement("span");dot.className="lcfx-ripple";
 dot.style.left=((event.clientX||rect.left+rect.width/2)-rect.left)+"px";dot.style.top=((event.clientY||rect.top+rect.height/2)-rect.top)+"px";
 if(getComputedStyle(target).position==="static")target.style.position="relative";
 target.style.overflow="hidden";target.appendChild(dot);dot.addEventListener("animationend",()=>dot.remove(),{once:true});
},{passive:true});
load();
