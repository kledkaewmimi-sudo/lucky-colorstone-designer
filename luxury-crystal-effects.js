/* UAT Luxury Crystal runtime — isolated, mobile-first effects. */
const SETTINGS_VERSION=4;
const DEFAULTS={version:SETTINGS_VERSION,enabled:true,aurora:true,luckyAura:false,sparkle:false,selectedGlow:false,touchRipple:false,buttonShine:false,stepMotion:false};
const CLASS_MAP={aurora:"lcfx-aurora",luckyAura:"lcfx-lucky-aura",sparkle:"lcfx-sparkle",selectedGlow:"lcfx-selected-glow",buttonShine:"lcfx-button-shine",stepMotion:"lcfx-step-motion"};
const REDUCED=window.matchMedia("(prefers-reduced-motion: reduce)");
const CARD_SELECTOR=".stone-card,[data-stone-id],[data-charm-id],[data-spacer-id]";
let config={...DEFAULTS},cardObserver=null,cardMutationObserver=null,stepMutationObserver=null,refreshQueued=false;
const motionAllowed=()=>!REDUCED.matches&&!document.hidden;
function syncClasses(){
 const enabled=!!config.enabled;
 Object.entries(CLASS_MAP).forEach(([key,cls])=>document.body.classList.toggle(cls,enabled&&!!config[key]));
 document.body.classList.toggle("lcfx-motion-paused",!motionAllowed());
}
function ensureAuroraLayer(){
 if(!config.enabled||!config.aurora)return;
 if(!document.getElementById("luckyLuxuryCrystalLayer")){
  const layer=document.createElement("div");layer.id="luckyLuxuryCrystalLayer";layer.setAttribute("aria-hidden","true");document.body.appendChild(layer);
 }
}
function syncCards(){
 if(!config.enabled||!config.sparkle){
  document.querySelectorAll(".lcfx-card-sparkle").forEach(node=>node.remove());
  cardObserver?.disconnect();return;
 }
 document.querySelectorAll(CARD_SELECTOR).forEach(card=>{
  let node=card.querySelector(":scope > .lcfx-card-sparkle");
  if(!node){node=document.createElement("span");node.className="lcfx-card-sparkle";node.setAttribute("aria-hidden","true");card.appendChild(node);}
  cardObserver?.observe(node);
 });
}
function queueCardSync(){
 if(refreshQueued)return;refreshQueued=true;
 requestAnimationFrame(()=>{refreshQueued=false;syncCards();});
}
function setupObservers(){
 cardMutationObserver?.disconnect();stepMutationObserver?.disconnect();cardObserver?.disconnect();
 cardMutationObserver=null;stepMutationObserver=null;cardObserver=null;
 if(!config.enabled)return;
 if(config.sparkle){
  if("IntersectionObserver" in window)cardObserver=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.classList.toggle("lcfx-in-view",entry.isIntersecting)),{threshold:.05});
  const root=document.querySelector(".app-content");
  if(root&&"MutationObserver" in window){
   cardMutationObserver=new MutationObserver(records=>{
    const changed=records.some(record=>[...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&(node.matches?.(CARD_SELECTOR)||node.querySelector?.(CARD_SELECTOR))));
    if(changed)queueCardSync();
   });
   cardMutationObserver.observe(root,{childList:true,subtree:true});
  }
 }
 if(config.stepMotion&&"MutationObserver" in window){
  stepMutationObserver=new MutationObserver(records=>records.forEach(record=>{
   const step=record.target;
   if(!step.classList.contains("active")){step.dataset.lcfxWasActive="";step.classList.remove("lcfx-step-enter");return;}
   if(step.dataset.lcfxWasActive!=="1"&&motionAllowed()){
    step.dataset.lcfxWasActive="1";step.classList.add("lcfx-step-enter");
   }
  }));
  document.querySelectorAll(".step-view").forEach(step=>stepMutationObserver.observe(step,{attributes:true,attributeFilter:["class"]}));
 }
}
function apply(){
 syncClasses();ensureAuroraLayer();syncCards();setupObservers();
}
async function load(){
 try{
  const response=await fetch("/api/settings",{cache:"no-store"});
  if(!response.ok)throw new Error("settings unavailable");
  const data=await response.json(),saved=data?.luxuryCrystalEffects;
  config=saved&&Number(saved.version)>=SETTINGS_VERSION?{...DEFAULTS,...saved}:{...DEFAULTS};
 }catch(error){config={...DEFAULTS};console.info("[Luxury Crystal] Settings unavailable; using isolated UAT defaults.");}
 if(document.body)apply();
}
window.addEventListener("storage",event=>{if(event.key==="lucky_colorstone_settings")load();});
window.addEventListener("storage_sync",load);window.addEventListener("crm:authenticated",load);
document.addEventListener("visibilitychange",()=>{document.body.classList.toggle("lcfx-motion-paused",!motionAllowed());});
REDUCED.addEventListener?.("change",()=>document.body.classList.toggle("lcfx-motion-paused",!motionAllowed()));
if(config.buttonShine||config.touchRipple){
 document.addEventListener("click",event=>{
  if(!config.enabled||!motionAllowed())return;
  const target=event.target.closest("button:not(:disabled),.stone-card,[data-stone-id],[data-charm-id],[data-spacer-id]");
  if(!target)return;
  if(config.buttonShine&&target.matches("button:not(:disabled)")){
   const glint=document.createElement("span");glint.className="lcfx-button-glint";glint.setAttribute("aria-hidden","true");target.appendChild(glint);
   glint.addEventListener("animationend",()=>glint.remove(),{once:true});
  }
  if(config.touchRipple){
   const rect=target.getBoundingClientRect(),ripple=document.createElement("span");ripple.className="lcfx-ripple";ripple.setAttribute("aria-hidden","true");
   ripple.style.left=(event.clientX||rect.left+rect.width/2)+"px";ripple.style.top=(event.clientY||rect.top+rect.height/2)+"px";document.body.appendChild(ripple);
   ripple.addEventListener("animationend",()=>ripple.remove(),{once:true});
  }
 },{passive:true});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",load,{once:true});else load();
