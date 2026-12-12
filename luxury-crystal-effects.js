/* UAT Luxury Crystal runtime — mobile-first, additive and fail-safe. */
const SETTINGS_VERSION=2;\nconst DEFAULTS={version:SETTINGS_VERSION,enabled:true,aurora:true,luckyAura:true,sparkle:true,selectedGlow:true,touchRipple:true,buttonShine:true,stepMotion:true};
const CLASS_MAP={aurora:"lcfx-aurora",luckyAura:"lcfx-lucky-aura",sparkle:"lcfx-sparkle",selectedGlow:"lcfx-selected-glow",buttonShine:"lcfx-button-shine",stepMotion:"lcfx-step-motion"};
const REDUCED=window.matchMedia("(prefers-reduced-motion: reduce)");
let config={...DEFAULTS},cardObserver=null;
const CARD_SELECTOR=".stone-card,[data-stone-id],[data-charm-id],[data-spacer-id]";
function motionAllowed(){return !REDUCED.matches&&!document.hidden;}
function apply(){
 const active=!!config.enabled;
 Object.entries(CLASS_MAP).forEach(([key,cls])=>document.body.classList.toggle(cls,active&&!!config[key]));
 document.body.classList.toggle("lcfx-motion-paused",!motionAllowed());syncCards();
}
function syncCards(){
 if(!document.body.classList.contains("lcfx-sparkle")){document.querySelectorAll(".lcfx-card-sparkle").forEach(node=>node.remove());return;}
 document.querySelectorAll(CARD_SELECTOR).forEach(card=>{
  if(!card.querySelector(":scope > .lcfx-card-sparkle")){const node=document.createElement("span");node.className="lcfx-card-sparkle";node.setAttribute("aria-hidden","true");card.appendChild(node);}
  const node=card.querySelector(":scope > .lcfx-card-sparkle");if(cardObserver)cardObserver.observe(node);
 });
}
function mount(){
 if(!document.getElementById("luckyLuxuryCrystalLayer")){const layer=document.createElement("div");layer.id="luckyLuxuryCrystalLayer";layer.setAttribute("aria-hidden","true");document.body.appendChild(layer);}
 if("IntersectionObserver" in window&&!cardObserver)cardObserver=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.classList.toggle("lcfx-in-view",entry.isIntersecting)),{threshold:.05});
 apply();
}
async function load(){
 try{const r=await fetch("/api/settings",{cache:"no-store"});if(!r.ok)throw new Error("settings unavailable");const s=await r.json();const saved=s?.luxuryCrystalEffects;config=saved&&Number(saved.version)>=SETTINGS_VERSION?{...DEFAULTS,...saved}:{...DEFAULTS};}
 catch(e){config={...DEFAULTS};console.info("[Luxury Crystal] Settings unavailable; using enabled UAT defaults.");}
 if(document.body)mount();
}
let refreshQueuedFlag=false;
function refresh(){if(refreshQueuedFlag)return;refreshQueuedFlag=true;queueMicrotask(()=>{refreshQueuedFlag=false;syncCards();});}

window.addEventListener("storage",e=>{if(e.key==="lucky_colorstone_settings")load();});
window.addEventListener("storage_sync",load);window.addEventListener("crm:authenticated",load);
document.addEventListener("visibilitychange",apply);REDUCED.addEventListener?.("change",apply);
if("MutationObserver" in window){const observer=new MutationObserver(records=>{let cardsChanged=false;records.forEach(record=>{if(record.type==="childList"){cardsChanged=true;return;}if(!record.target.classList.contains("step-view"))return;const step=record.target;if(!step.classList.contains("active")){step.dataset.lcfxWasActive="";step.classList.remove("lcfx-step-enter");return;}if(step.dataset.lcfxWasActive!=="1"&&document.body.classList.contains("lcfx-step-motion")&&motionAllowed()){step.dataset.lcfxWasActive="1";step.classList.add("lcfx-step-enter");}});if(cardsChanged)refresh();});const start=()=>observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});if(document.body)start();else document.addEventListener("DOMContentLoaded",start,{once:true});}
document.addEventListener("click",event=>{
 if(!config.enabled||!motionAllowed())return;
 const target=event.target.closest("button:not(:disabled),.stone-card,[data-stone-id],[data-charm-id],[data-spacer-id]");if(!target)return;
 if(config.buttonShine&&target.matches("button:not(:disabled)")){const glint=document.createElement("span");glint.className="lcfx-button-glint";glint.setAttribute("aria-hidden","true");target.appendChild(glint);glint.addEventListener("animationend",()=>glint.remove(),{once:true});}
 if(!config.touchRipple)return;
 const rect=target.getBoundingClientRect(),ripple=document.createElement("span");ripple.className="lcfx-ripple";ripple.setAttribute("aria-hidden","true");
 ripple.style.left=(event.clientX||rect.left+rect.width/2)+"px";ripple.style.top=(event.clientY||rect.top+rect.height/2)+"px";document.body.appendChild(ripple);
 ripple.addEventListener("animationend",()=>ripple.remove(),{once:true});
},{passive:true});
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",load,{once:true});else load();
