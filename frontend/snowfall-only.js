// Isolated snowfall overlay: Step 3 only. No touch ripple or other effects.
const PARTICLE_COUNT = 48;
const GLYPHS = ["❄", "✧", "·", "✦", "❅"];
const layer = document.createElement("div");
layer.id = "luckySnowfallLayer";
layer.setAttribute("aria-hidden", "true");
for (let i = 0; i < PARTICLE_COUNT; i += 1) {
  const particle = document.createElement("span");
  particle.className = "lc-snow-particle";
  particle.textContent = GLYPHS[i % GLYPHS.length];
  particle.style.setProperty("--snow-x", (Math.random() * 100).toFixed(2) + "%");
  particle.style.setProperty("--snow-size", (7 + Math.random() * 12).toFixed(1) + "px");
  particle.style.setProperty("--snow-duration", (7 + Math.random() * 9).toFixed(2) + "s");
  particle.style.setProperty("--snow-delay", (-Math.random() * 16).toFixed(2) + "s");
  particle.style.setProperty("--snow-drift", ((Math.random() - 0.5) * 100).toFixed(1) + "px");
  particle.style.setProperty("--snow-opacity", (0.38 + Math.random() * 0.5).toFixed(2));
  layer.appendChild(particle);
}
document.body.appendChild(layer);
const step3 = document.getElementById("stepView3");
const syncSnowfall = () => {
  document.body.classList.toggle("snowfall-step3-active", Boolean(step3?.classList.contains("active")));
};
if (step3) {
  new MutationObserver(syncSnowfall).observe(step3, { attributes: true, attributeFilter: ["class"] });
  syncSnowfall();
}
