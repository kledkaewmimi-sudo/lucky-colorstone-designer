/* CRM panel for UAT visual feature flags. These flags are cosmetic, not access-control secrets. */
const SETTINGS_VERSION=9;
const DEFAULTS={version:SETTINGS_VERSION,enabled:true,aurora:true,luckyAura:true,sparkle:true,selectedGlow:true,touchRipple:true,buttonShine:true,step3Magic:true,selectionPulse:true};
const OPTIONS=[["aurora","Aurora Background","แสงบรรยากาศพื้นหลัง"],["luckyAura","Lucky Aura","ออร่ารอบน้อง Lucky"],["sparkle","Crystal Sparkle","ประกายแสงบนการ์ดหิน"],["selectedGlow","Selected Glow","ไฮไลต์หินหรือ Charm ที่เลือก"],["touchRipple","Touch Ripple","แสงกระเพื่อมเมื่อแตะ"],["buttonShine","Button Shine","แสงสะท้อนบนปุ่ม"],["step3Magic","Step 3 Magic","ประกายแสงโปรยปรายและแสงวิ่งบนหน้าเลือกหิน"],["selectionPulse","Selection Pulse","ขอบการ์ดหินที่เลือกเรืองแสงและกระเพื่อมเบา ๆ"]];
const $=id=>document.getElementById(id);
let settings={};
async function read(){const r=await fetch("/api/settings",{cache:"no-store"});if(!r.ok)throw new Error("โหลด Settings ไม่สำเร็จ");return r.json();}
async function save(){const status=$("lcfxAdminStatus");status.textContent="กำลังบันทึก...";
 try{const current=await read();const next={...current,luxuryCrystalEffects:{...settings,version:SETTINGS_VERSION}};const r=await fetch("/api/settings/save",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(next)});if(!r.ok)throw new Error("บันทึกไม่สำเร็จ");localStorage.setItem("lucky_colorstone_settings",JSON.stringify(await r.json()));window.dispatchEvent(new Event("storage_sync"));status.textContent="บันทึกแล้ว · UAT";}catch(e){status.textContent=e.message||"บันทึกไม่สำเร็จ";}}
function render(){
 const host=$("tabSettings");if(!host)return;
 if($("lcfxAdminPanel")){const panel=$("lcfxAdminPanel");const master=$("lcfxEnabled");if(master)master.checked=!!settings.enabled;panel.querySelectorAll("[data-lcfx]").forEach(input=>input.checked=!!settings[input.dataset.lcfx]);return;}
 const panel=document.createElement("section");panel.className="panel card-panel lcfx-admin-panel";panel.id="lcfxAdminPanel";
 panel.innerHTML='<div class="panel-header"><h4>Luxury Crystal Effects</h4><span class="brand-badge">UAT Preview</span></div><div class="panel-body"><p class="lcfx-admin-intro">เปิด/ปิดเอฟเฟกต์แสงได้โดยไม่เปลี่ยน Background หรือรูปภาพสินค้าเดิม เปิดใช้งานเอฟเฟกต์ทั้งหมด</p><label class="lcfx-admin-row"><span><strong>Master Switch</strong><small>เปิดหรือปิดเอฟเฟกต์ทั้งหมด</small></span><input id="lcfxEnabled" type="checkbox"></label><div class="lcfx-admin-grid">'+OPTIONS.map(([key,title,desc])=>'<label class="lcfx-admin-row"><span><strong>'+title+'</strong><small>'+desc+'</small></span><input type="checkbox" data-lcfx="'+key+'"></label>').join("")+'</div><div class="lcfx-admin-actions"><button class="btn btn-primary" id="lcfxSave" type="button">Save Effects</button><button class="btn btn-outline" id="lcfxOff" type="button">Emergency Off</button><button class="btn btn-outline" id="lcfxReset" type="button">Restore Defaults</button></div><p class="lcfx-admin-status" id="lcfxAdminStatus" role="status">ยังไม่ได้เปลี่ยนการตั้งค่า</p></div>';
 const anchor=host.querySelector(".settings-card-container");(anchor||host).appendChild(panel);
 const master=$("lcfxEnabled");master.checked=!!settings.enabled;
 panel.querySelectorAll("[data-lcfx]").forEach(input=>input.checked=!!settings[input.dataset.lcfx]);
 master.addEventListener("change",()=>settings.enabled=master.checked);
 panel.querySelectorAll("[data-lcfx]").forEach(input=>input.addEventListener("change",()=>settings[input.dataset.lcfx]=input.checked));
 $("lcfxSave").addEventListener("click",save);
 $("lcfxOff").addEventListener("click",()=>{settings={...DEFAULTS,enabled:false};master.checked=false;panel.querySelectorAll("[data-lcfx]").forEach(i=>i.checked=true);save();});
 $("lcfxReset").addEventListener("click",()=>{settings={...DEFAULTS};master.checked=true;panel.querySelectorAll("[data-lcfx]").forEach(i=>i.checked=true);save();});
}
async function init(){
 if(localStorage.getItem("lucky_crm_session")!=="true")return;
 try{const data=await read();const saved=data.luxuryCrystalEffects;settings=saved&&Number(saved.version)>=SETTINGS_VERSION?{...DEFAULTS,...saved}:{...DEFAULTS};}catch{settings={...DEFAULTS};}
 render();
}
document.addEventListener("DOMContentLoaded",init,{once:true});
window.addEventListener("crm:authenticated",init);
