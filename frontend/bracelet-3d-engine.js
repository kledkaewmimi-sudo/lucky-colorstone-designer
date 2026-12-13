/**
 * Lucky Colorstone 3D bracelet engine.
 * Uses the existing Step 3 resolved layout and the selected catalog photo for each stone.
 * Loaded lazily so the existing 2D SVG remains the default and incurs no WebGL cost.
 */
const THREE_MODULE_URL = 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
let threePromise;
function loadThree() {
  if (!threePromise) threePromise = import(THREE_MODULE_URL).catch((error) => {
    threePromise = null;
    throw new Error(`THREE_MODULE_LOAD_FAILED: ${error?.message || error}`);
  });
  return threePromise;
}
function getComponentImage(component = {}) {
  const source = component.visualImage
    || component.image
    || (Array.isArray(component.visualVariants) ? component.visualVariants[component.visualVariantIndex || 0] : '');
  if (!source) return '';
  if (/^(https?:|data:|blob:|\/)/i.test(source)) return source;
  return `/${source.replace(/^\.\//, '')}`;
}
function getStoneDiameter(component = {}, node = {}) {
  const candidates = [component.nominalProductSizeMm, component.sizeMm, node.sizeMm];
  for (const value of candidates) {
    const number = Number(value);
    if (Number.isFinite(number) && number > 0) return number;
  }
  return 4;
}
function getCachedTexture(THREE, component, textureLoader, textureCache, onTextureReady) {
  const imageUrl = getComponentImage(component);
  if (!imageUrl) return null;
  if (textureCache.has(imageUrl)) return textureCache.get(imageUrl);
  const texture = textureLoader.load(imageUrl, () => onTextureReady?.(), undefined, (error) => {
    console.warn('[Step3 3D] Catalog stone image failed to load:', imageUrl, error);
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  const cropScale = 0.76;
  texture.repeat.set(cropScale, cropScale);
  texture.offset.set((1 - cropScale) / 2, (1 - cropScale) / 2);
  textureCache.set(imageUrl, texture);
  return texture;
}
function makeGemMaterial(THREE, component, textureLoader, textureCache, onTextureReady) {
  const catalogColor = /^#?[0-9a-f]{6}$/i.test(String(component.color || ''))
    ? Number.parseInt(String(component.color).replace('#', ''), 16)
    : 0xb6a2c7;
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.01,
    clearcoat: 0.68,
    clearcoatRoughness: 0.2,
    reflectivity: 0.62,
    specularIntensity: 0.58
  });
  const imageUrl = getComponentImage(component);
  const texture = getCachedTexture(THREE, component, textureLoader, textureCache, onTextureReady);
  if (texture) {
    material.map = texture;
    material.color.set(0xffffff);
  } else {
    material.color.set(catalogColor);
  }
  return material;
}
function makeSpacerMaterial(THREE, component) {
  const color = component.color && /^#?[0-9a-f]{6}$/i.test(String(component.color))
    ? Number.parseInt(String(component.color).replace('#', ''), 16) : 0xd6b56e;
  return new THREE.MeshStandardMaterial({ color, metalness: 0.86, roughness: 0.24 });
}
function makeBeadGeometry(THREE, component) {
  const shape = String(component.renderShape || '').toLowerCase();
  if (shape.includes('cube') || shape.includes('square')) return new THREE.BoxGeometry(1, 1, 1);
  if (shape.includes('hex')) return new THREE.IcosahedronGeometry(0.5, 1);
  if (shape.includes('irregular')) return new THREE.IcosahedronGeometry(0.5, 2);
  return new THREE.SphereGeometry(0.5, 48, 36);
}
function disposeGroup(group) {
  group.traverse((object) => {
    if (!object.isMesh) return;
    object.geometry?.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => {
      if (!material) return;
      material.userData = material.userData || {};
      material.userData.luckyDisposed = true;
      // Textures are shared and owned by the engine-level cache.
      // Disposing one bead must not invalidate the same stone image on other beads.
      material.dispose();
    });
  });
}
function buildBraceletGroup(THREE, layout, textureLoader, textureCache, onTextureReady) {
  const group = new THREE.Group();
  const nodes = Array.isArray(layout?.nodes) ? layout.nodes : [];
  const circumferenceMm = Number(layout?.summary?.loopCircumferenceMm) || Number(layout?.summary?.braceletLengthMm) || 180;
  const radius = Math.max(1, circumferenceMm / (Math.PI * 2));
  const cord = new THREE.Mesh(
    new THREE.TorusGeometry(radius, Math.max(0.45, Math.min(0.85, radius * 0.012)), 10, Math.max(128, nodes.length * 10)),
    new THREE.MeshStandardMaterial({ color: 0xc5a66a, metalness: 0.42, roughness: 0.52 })
  );
  group.add(cord);
  nodes.forEach((node) => {
    if (!node?.isPlaced || !node.component) return;
    const component = node.component;
    const type = String(component.type || 'stone');
    if (type === 'empty') return;
    const diameterMm = type === 'charm'
      ? Math.max(3, Number(component.pendantBodyWidthMm || component.renderWidthMm || component.sizeMm || 8))
      : type === 'spacer'
        ? Math.max(1.2, Number(component.renderSizeMm || component.displaySizeMm || 2))
        : getStoneDiameter(component, node);
    const radiusMm = Math.max(0.55, diameterMm / 2);
    const angle = Number(node.centerAngle) || 0;
    let geometry;
    let material;
    if (type === 'spacer') {
      // The bracelet sits in the XY plane and the camera looks along Z.
      // Rotate the cylinder so its flat face is visible from the front.
      geometry = new THREE.CylinderGeometry(radiusMm * 0.72, radiusMm * 0.72, Math.max(0.7, Number(component.thicknessMm || 1.2)), 20);
      geometry.rotateX(Math.PI / 2);
      material = makeSpacerMaterial(THREE, component);
    } else if (type === 'charm') {
      const charmWidth = Math.max(3, Number(component.pendantBodyWidthMm || component.renderWidthMm || diameterMm));
      const charmHeight = Math.max(charmWidth, Number(component.pendantBodyHeightMm || component.renderHeightMm || charmWidth * 1.3));
      const charmDepth = Math.max(1.15, Math.min(2.4, charmWidth * 0.085));
      const halfW = charmWidth / 2;
      const halfH = charmHeight / 2;
      const corner = Math.min(charmWidth * 0.22, charmHeight * 0.14, 3.2);
      const silhouette = new THREE.Shape();
      silhouette.moveTo(-halfW + corner, -halfH);
      silhouette.lineTo(halfW - corner, -halfH);
      silhouette.quadraticCurveTo(halfW, -halfH, halfW, -halfH + corner);
      silhouette.lineTo(halfW, halfH - corner);
      silhouette.quadraticCurveTo(halfW, halfH, halfW - corner, halfH);
      silhouette.lineTo(-halfW + corner, halfH);
      silhouette.quadraticCurveTo(-halfW, halfH, -halfW, halfH - corner);
      silhouette.lineTo(-halfW, -halfH + corner);
      silhouette.quadraticCurveTo(-halfW, -halfH, -halfW + corner, -halfH);
      geometry = new THREE.ExtrudeGeometry(silhouette, {
        depth: charmDepth,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: Math.min(0.48, charmDepth * 0.28),
        bevelThickness: Math.min(0.42, charmDepth * 0.24),
        curveSegments: 12
      });
      geometry.translate(0, 0, -charmDepth / 2);
      const metalColor = /^#?[0-9a-f]{6}$/i.test(String(component.metalColor || component.color || ''))
        ? Number.parseInt(String(component.metalColor || component.color).replace('#', ''), 16)
        : 0xc9a45b;
      material = new THREE.MeshPhysicalMaterial({
        color: metalColor,
        metalness: 0.88,
        roughness: 0.25,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18
      });
      const imageUrl = getComponentImage(component);
      if (imageUrl) {
        const faceMaterial = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          alphaTest: 0.025,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1
        });
        const texture = getCachedTexture(THREE, component, textureLoader, textureCache, onTextureReady);
        faceMaterial.map = texture;
        const faceOffset = charmDepth / 2 + 0.035;
        const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(charmWidth, charmHeight), faceMaterial);
        frontFace.position.z = faceOffset;
        const backMaterial = faceMaterial.clone();
        backMaterial.map = texture;
        const backFace = new THREE.Mesh(new THREE.PlaneGeometry(charmWidth, charmHeight), backMaterial);
        backFace.position.z = -faceOffset;
        backFace.rotation.y = Math.PI;
        // Keep both faces visually consistent when the visitor rotates the charm.
        geometry.userData.luckyCharmFaces = [frontFace, backFace];
      }
    } else {
      geometry = makeBeadGeometry(THREE, component);
      geometry.scale(diameterMm, diameterMm, diameterMm);
      material = makeGemMaterial(THREE, component, textureLoader, textureCache, onTextureReady);
    }
    const bead = new THREE.Mesh(geometry, material);
    if (type === 'charm' && Array.isArray(geometry.userData?.luckyCharmFaces)) {
      geometry.userData.luckyCharmFaces.forEach((face) => bead.add(face));
    }
    const charmHeight = type === 'charm'
      ? Math.max(diameterMm, Number(component.pendantBodyHeightMm || component.renderHeightMm || diameterMm * 1.3))
      : 0;
    // Hang each charm radially outward from its own point on the bracelet,
    // rather than shifting every charm toward the global bottom of the scene.
    const radialOffset = type === 'charm' ? charmHeight * 0.42 : 0;
    const radialDistance = radius + radialOffset;
    bead.position.set(Math.cos(angle) * radialDistance, Math.sin(angle) * radialDistance, type === 'charm' ? 0.15 : 0);
    bead.rotation.z = type === 'charm' ? angle - Math.PI / 2 : angle + Math.PI / 2;
    bead.userData.componentId = String(component.uniqueId || component.id || node.index);
    bead.userData.componentType = type;
    bead.userData.catalogImage = getComponentImage(component);
    group.add(bead);
  });
  return group;
}
export async function createBracelet3DEngine(container, initialLayout, options = {}) {
  if (!(container instanceof HTMLElement)) throw new Error('BRACELET_3D_CONTAINER_REQUIRED');
  const THREE = await loadThree();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(options.backgroundColor || 0xfaf8f4);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 2000);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  const mobileViewport = container.clientWidth <= 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileViewport ? 1.25 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.domElement.setAttribute('aria-label', 'ภาพกำไลสามมิติ หมุนดูได้ทุกมุม');
  Object.assign(renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });
  container.replaceChildren(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8c8278, 1.55));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
  keyLight.position.set(70, 90, 110);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xffe6c2, 0.72);
  fillLight.position.set(-90, -30, 60);
  scene.add(fillLight);
  const braceletRoot = new THREE.Group();
  scene.add(braceletRoot);
  const textureLoader = new THREE.TextureLoader();
  const textureCache = new Map();
  let braceletGroup = null;
  let disposed = false;
  let theta = 0;
  let phi = Math.PI / 2.35;
  let distance = 0;
  let autoRotateFrame = null;
  let previousFrameTime = 0;
  const render = () => { if (!disposed) renderer.render(scene, camera); };
  const updateCamera = () => {
    const radius = distance;
    camera.position.set(
      radius * Math.sin(phi) * Math.sin(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.cos(theta)
    );
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    render();
  };
  const resize = () => {
    if (disposed) return;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  let layoutSignature = '';
  const getLayoutSignature = (layout) => JSON.stringify({
    circumference: layout?.summary?.loopCircumferenceMm ?? layout?.summary?.braceletLengthMm ?? 180,
    nodes: (Array.isArray(layout?.nodes) ? layout.nodes : []).map((node) => {
      const component = node?.component || {};
      return {
        id: component.uniqueId ?? component.id ?? node?.index,
        type: component.type,
        placed: Boolean(node?.isPlaced),
        angle: Number(node?.centerAngle) || 0,
        size: node?.sizeMm,
        renderSize: component.renderSizeMm,
        nominalSize: component.nominalProductSizeMm,
        width: component.pendantBodyWidthMm,
        height: component.pendantBodyHeightMm,
        image: getComponentImage(component),
        color: component.color,
        shape: component.renderShape
      };
    })
  });
  let pendingLayout = null;
  let pendingLayoutFrame = null;
  const applyLayout = (layout) => {
    if (disposed) return;
    const nextSignature = getLayoutSignature(layout);
    if (nextSignature === layoutSignature) return;
    // Reuse cached catalog textures and coalesce layout changes before rebuilding.
    const nextGroup = buildBraceletGroup(THREE, layout, textureLoader, textureCache, render);
    const previousGroup = braceletGroup;
    braceletGroup = nextGroup;
    braceletRoot.add(nextGroup);
    if (previousGroup) {
      braceletRoot.remove(previousGroup);
      disposeGroup(previousGroup);
    }
    layoutSignature = nextSignature;
    const circumference = Number(layout?.summary?.loopCircumferenceMm) || Number(layout?.summary?.braceletLengthMm) || 180;
    const extent = Math.max(1, circumference / (Math.PI * 2));
    distance = Math.max(120, extent * 4.9);
    updateCamera();
  };
  const setLayout = (layout) => {
    if (disposed) return;
    pendingLayout = layout;
    if (pendingLayoutFrame !== null) return;
    // Defer 3D work until the next frame so the tap and the canonical 2D update
    // are not blocked by geometry/material creation. Multiple rapid taps collapse
    // into one rebuild using the latest resolved layout.
    pendingLayoutFrame = requestAnimationFrame(() => {
      pendingLayoutFrame = null;
      const latestLayout = pendingLayout;
      pendingLayout = null;
      applyLayout(latestLayout);
    });
  };
  const stopAutoRotate = () => {
    if (autoRotateFrame !== null) cancelAnimationFrame(autoRotateFrame);
    autoRotateFrame = null;
    previousFrameTime = 0;
  };
  const autoRotateTick = (now) => {
    if (disposed || autoRotateFrame === null) return;
    if (previousFrameTime) theta += ((now - previousFrameTime) / 1000) * 0.42;
    previousFrameTime = now;
    updateCamera();
    autoRotateFrame = requestAnimationFrame(autoRotateTick);
  };
  resize();
  applyLayout(initialLayout);
  return {
    renderer, scene, camera,
    setLayout,
    setCameraOrbit(nextTheta, nextPhi) {
      theta = Number(nextTheta) || 0;
      phi = Math.max(0.12, Math.min(Math.PI - 0.12, Number(nextPhi) || Math.PI / 2));
      updateCamera();
    },
    rotateBy(deltaTheta, deltaPhi) {
      theta += Number(deltaTheta) || 0;
      phi = Math.max(0.12, Math.min(Math.PI - 0.12, phi + (Number(deltaPhi) || 0)));
      updateCamera();
    },
    resetView() {
      theta = 0;
      phi = Math.PI / 2.35;
      updateCamera();
    },
    setAutoRotate(enabled) {
      stopAutoRotate();
      if (enabled) autoRotateFrame = requestAnimationFrame(autoRotateTick);
    },
    dispose() {
      if (disposed) return;
      stopAutoRotate();
      disposed = true;
      if (pendingLayoutFrame !== null) cancelAnimationFrame(pendingLayoutFrame);
      pendingLayoutFrame = null;
      pendingLayout = null;
      observer.disconnect();
      if (braceletGroup) disposeGroup(braceletGroup);
      textureCache.forEach((texture) => texture.dispose());
      textureCache.clear();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
export async function isBracelet3DWebGLAvailable() {
  try {
    const THREE = await loadThree();
    const canvas = document.createElement('canvas');
    return Boolean((canvas.getContext('webgl2') || canvas.getContext('webgl')) && THREE.WebGLRenderer);
  } catch { return false; }
}
