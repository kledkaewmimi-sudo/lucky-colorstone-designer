/* Lightweight snowfall for Step 3 only. No touch handlers, CRM flags, or other effects. */
(() => {
  const PARTICLE_COUNT = 48;
  const GLYPHS = ["❄", "✧", "·", "✦", "❅"];
  const step = document.getElementById("stepView3");
  if (!step || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  layer.id = "luckySnowfallLayer";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    const particle = document.createElement("span");
    particle.className = "lc-snow-particle";
    particle.textContent = GLYPHS[i % GLYPHS.length];
    particle.style.setProperty("--x", (Math.random() * 100).toFixed(2) + "%");
    particle.style.setProperty("--size", (7 + Math.random() * 12).toFixed(1) + "px");
    particle.style.setProperty("--duration", (7 + Math.random() * 9).toFixed(2) + "s");
    particle.style.setProperty("--delay", (-Math.random() * 16).toFixed(2) + "s");
    particle.style.setProperty("--drift", ((Math.random() - 0.5) * 100).toFixed(1) + "px");
    layer.appendChild(particle);
  }
  document.body.appendChild(layer);
  const syncStep = () => document.body.classList.toggle("snowfall-step3-active", step.classList.contains("active"));
  syncStep();
  new MutationObserver(syncStep).observe(step, { attributes: true, attributeFilter: ["class"] });
})();
