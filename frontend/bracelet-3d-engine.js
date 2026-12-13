/**
 * Lucky Colorstone — isolated 3D bracelet foundation.
 * Loaded only by the future Step 3 3D viewer; it does not alter the 2D SVG renderer.
 * Three.js is fetched lazily from a pinned ESM CDN version.
 */
const THREE_MODULE_URL = 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';

const STONE_PALETTE = Object.freeze({
  amethyst: 0x8560b5,
  rose: 0xe8a4b4,
  quartz: 0xe8d6d1,
  jade: 0x4b9a75,
  aventurine: 0x47866d,
  tiger: 0xb77b32,
  rutile: 0xc79a35,
  pearl: 0xf1e9dc,
  obsidian: 0x282832,
  agate: 0x9d746e,
  lapis: 0x294d91,
  citrine: 0xd6a72d,
  default: 0x9a8c9f
});

let threePromise;

function loadThree() {
  if (!threePromise) {
    threePromise = import(THREE_MODULE_URL).catch((error) => {
      threePromise = null;
      throw new Error(`THREE_MODULE_LOAD_FAILED: ${error?.message || error}`);
    });
  }
  return threePromise;
}

function getStoneColor(component = {}) {
  const id = String(component.stoneId || component.id || '').toLowerCase();
  const name = String(component.nameEn || component.name || '').toLowerCase();
  const key = `${id} ${name}`;
  const match = Object.keys(STONE_PALETTE).find((candidate) => candidate !== 'default' && key.includes(candidate));
  return STONE_PALETTE[match || 'default'];
}

function getPhysicalDiameter(component = {}, node = {}) {
  const candidates = [
    component.renderSizeMm,
    component.nominalProductSizeMm,
    component.sizeMm,
    node.sizeMm
  ];
  for (const value of candidates) {
    const number = Number(value);
    if (Number.isFinite(number) && number > 0) return number;
  }
  return 4;
}

function makeGemMaterial(THREE, component) {
  const color = getStoneColor(component);
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    reflectivity: 0.72
  });
}

function makeSpacerMaterial(THREE, component) {
  const color = component.color && /^#?[0-9a-f]{6}$/i.test(String(component.color))
    ? Number.parseInt(String(component.color).replace('#', ''), 16)
    : 0xd6b56e;
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 0.86,
    roughness: 0.24
  });
}

function makeBeadGeometry(THREE, component) {
  const shape = String(component.renderShape || '').toLowerCase();
  if (shape.includes('cube') || shape.includes('square')) {
    return new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
  }
  if (shape.includes('hex')) {
    return new THREE.IcosahedronGeometry(0.5, 1);
  }
  // Medium-faceted spherical silhouette suitable for the initial 2–4 mm prototype.
  return new THREE.SphereGeometry(0.5, 24, 16);
}

function buildBraceletGroup(THREE, layout) {
  const group = new THREE.Group();
  const nodes = Array.isArray(layout?.nodes) ? layout.nodes : [];
  const circumferenceMm = Number(layout?.summary?.loopCircumferenceMm) || 180;
  const radius = Math.max(1, circumferenceMm / (Math.PI * 2));
  const tubeRadius = Math.max(0.55, Math.min(1.2, radius * 0.018));

  const cord = new THREE.Mesh(
    new THREE.TorusGeometry(radius, tubeRadius, 10, Math.max(96, nodes.length * 8)),
    new THREE.MeshStandardMaterial({ color: 0xc5a66a, metalness: 0.55, roughness: 0.48 })
  );
  group.add(cord);

  nodes.forEach((node) => {
    if (!node?.isPlaced || !node.component) return;
    const component = node.component;
    const type = String(component.type || 'stone');
    if (type === 'empty') return;

    const diameterMm = getPhysicalDiameter(component, node);
    const beadRadius = Math.max(0.65, diameterMm / 2);
    const geometry = type === 'spacer'
      ? new THREE.SphereGeometry(beadRadius, 20, 12)
      : makeBeadGeometry(THREE, component);
    geometry.scale(beadRadius * 2, beadRadius * 2, beadRadius * 2);

    const material = type === 'spacer'
      ? makeSpacerMaterial(THREE, component)
      : makeGemMaterial(THREE, component);
    const bead = new THREE.Mesh(geometry, material);
    const angle = Number(node.centerAngle) || 0;
    const radialDistance = radius + beadRadius * 0.12;
    bead.position.set(Math.cos(angle) * radialDistance, Math.sin(angle) * radialDistance, 0);
    bead.rotation.z = angle + Math.PI / 2;
    bead.userData.componentId = String(component.uniqueId || component.id || node.index);
    bead.userData.componentType = type;
    group.add(bead);
  });

  return group;
}

/**
 * Create an isolated renderer instance in a caller-owned container.
 * The caller supplies the existing resolved Step 3 layout object.
 */
export async function createBracelet3DEngine(container, initialLayout, options = {}) {
  if (!(container instanceof HTMLElement)) throw new Error('BRACELET_3D_CONTAINER_REQUIRED');
  const THREE = await loadThree();
  if (!THREE.WebGLRenderer) throw new Error('WEBGL_RENDERER_UNAVAILABLE');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(options.backgroundColor || 0xfaf8f4);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 2000);
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'low-power'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.domElement.setAttribute('aria-label', 'ภาพกำไลสามมิติ');
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.replaceChildren(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8c8278, 2.0));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
  keyLight.position.set(80, 100, 120);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xffe6c2, 1.1);
  fillLight.position.set(-90, -30, 50);
  scene.add(fillLight);

  const braceletRoot = new THREE.Group();
  scene.add(braceletRoot);
  let braceletGroup = null;
  let disposed = false;
  let frameId = 0;

  const resize = () => {
    if (disposed) return;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.set(0, 0, Math.max(90, Number(initialLayout?.summary?.loopCircumferenceMm || 180) * 1.2));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const replaceLayout = (layout) => {
    if (braceletGroup) {
      braceletRoot.remove(braceletGroup);
      braceletGroup.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
    }
    braceletGroup = buildBraceletGroup(THREE, layout);
    braceletRoot.add(braceletGroup);
    const extent = Math.max(1, Number(layout?.summary?.loopCircumferenceMm || 180) / (Math.PI * 2));
    camera.position.set(0, 0, Math.max(90, extent * 3.25));
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  };

  const render = () => {
    if (disposed) return;
    renderer.render(scene, camera);
    frameId = window.requestAnimationFrame(render);
  };

  replaceLayout(initialLayout);
  render();

  return {
    renderer,
    scene,
    camera,
    setLayout: replaceLayout,
    setHorizontalRotation(radians) {
      braceletRoot.rotation.y = Number(radians) || 0;
    },
    setAutoRotate(enabled) {
      braceletRoot.userData.autoRotate = Boolean(enabled);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      window.cancelAnimationFrame(frameId);
      observer.disconnect();
      braceletRoot.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}

export async function isBracelet3DWebGLAvailable() {
  try {
    const THREE = await loadThree();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(context && THREE.WebGLRenderer);
  } catch {
    return false;
  }
}
