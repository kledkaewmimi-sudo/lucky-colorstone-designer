/* UAT Luxury Crystal runtime — isolated, mobile-first effects. */
const SETTINGS_VERSION=9;
const DEFAULTS={version:SETTINGS_VERSION,enabled:true,aurora:true,luckyAura:true,sparkle:true,selectedGlow:true,touchRipple:true,buttonShine:true,step3Magic:true,selectionPulse:true};
const CLASS_MAP={aurora:"lcfx-aurora",luckyAura:"lcfx-lucky-aura",sparkle:"lcfx-sparkle",selectedGlow:"lcfx-selected-glow",buttonShine:"lcfx-button-shine",step3Magic:"lcfx-step3-magic",selectionPulse:"lcfx-selection-pulse"};
const REDUCED=window.matchMedia("(prefers-reduced-motion: reduce)");
const CARD_SELECTOR=".stone-card,[data-stone-id],[data-charm-id],[data-spacer-id]";
let config={...DEFAULTS},cardObserver=null,cardMutationObserver=null,refreshQueued=false;
const motionAllowed=()=>!REDUCED.matches&&!document.hidden;
function syncClasses(){
 const enabled=!!config.enabled;
 Object.entries(CLASS_MAP).forEach(([key,cls])=>document.body.classList.toggle(cls,enabled&&!!config[key]));
 document.body.classList.toggle("lcfx-motion-paused",!motionAllowed());
}
function ensureStep3MagicLayer(){
 if(!config.enabled||!config.step3Magic||document.getElementById("luckyStep3MagicLayer"))return;
 const layer=document.createElement("div");layer.id="luckyStep3MagicLayer";layer.setAttribute("aria-hidden","true");
 for(let i=0;i<12;i++){
  const particle=document.createElement("span");particle.className="lcfx-falling-glint";particle.textContent=i%3===0?"✧":"·";
  particle.style.setProperty("--x",((i*37)%96+2)+"%");particle.style.setProperty("--delay",(-((i*1.73)%13))+"s");
  particle.style.setProperty("--duration",(10+(i%5)*2)+"s");particle.style.setProperty("--drift",(((i%2)?1:-1)*(12+(i%4)*7))+"px");
  particle.style.setProperty("--size",(10+(i%3)*4)+"px");layer.appendChild(particle);
 }
 for(let i=0;i<3;i++){const streak=document.createElement("span");streak.className="lcfx-light-streak";streak.style.setProperty("--streak-y",(18+i*29)+"%");streak.style.setProperty("--streak-delay",(-i*4.7)+"s");layer.appendChild(streak);}
 document.body.appendChild(layer);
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
 cardMutationObserver?.disconnect();cardObserver?.disconnect();
 cardMutationObserver=null;cardObserver=null;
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
}
function apply(){
 syncClasses();ensureAuroraLayer();ensureStep3MagicLayer();syncCards();setupObservers();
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
document.addEventListener("click",event=>{
 const card=event.target.closest?.(CARD_SELECTOR);
 if(!config.enabled||!config.selectionPulse||!card||card.matches(".stone-card--sold-out,[aria-disabled='true']"))return;
 requestAnimationFrame(()=>{
  if(!card.isConnected||!card.matches(".selected,.active,.is-selected,.stone-card-selected,[aria-pressed='true']"))return;
  const burst=document.createElement("span");burst.className="lcfx-selection-flare";burst.setAttribute("aria-hidden","true");burst.textContent="✧";
  card.appendChild(burst);burst.addEventListener("animationend",()=>burst.remove(),{once:true});
 });
},true);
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
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",load,{once:true});else load();
