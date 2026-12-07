import {
  TOURMALINE_CATALOG_FADE_MS,
  TOURMALINE_CATALOG_HOLD_MS,
  TOURMALINE_VISUAL_IMAGES
} from './tourmaline-visuals.js';

export function createTourmalineCatalogPreview(card) {
  const container = card?.querySelector('.stone-img-container');
  const pinkImage = container?.querySelector('img.stone-img');
  if (!container || !pinkImage) return null;

  card.dataset.tourmalineCatalogCard = 'true';
  const layers = TOURMALINE_VISUAL_IMAGES.map((imageUrl, index) => {
    const image = index === 0 ? pinkImage : card.ownerDocument.createElement('img');
    image.className = 'stone-img tourmaline-catalog-image';
    image.dataset.tourmalineCatalogLayer = String(index);
    image.src = imageUrl;
    image.style.opacity = index === 0 ? '1' : '0';
    if (index > 0) {
      image.alt = '';
      image.setAttribute('aria-hidden', 'true');
      container.appendChild(image);
    }
    return image;
  });

  return { root: card, layers };
}

function waitForImageReady(image, timeoutMs = 8000) {
  if (image.complete) return Promise.resolve((image.naturalWidth || 0) > 0);

  return new Promise((resolve) => {
    let complete = false;
    const finish = (ready) => {
      if (complete) return;
      complete = true;
      clearTimeout(timeoutId);
      image.removeEventListener('load', onLoad);
      image.removeEventListener('error', onError);
      resolve(ready && (image.naturalWidth || 0) > 0);
    };
    const onLoad = () => finish(true);
    const onError = () => finish(false);
    const timeoutId = setTimeout(() => finish((image.naturalWidth || 0) > 0), timeoutMs);
    image.addEventListener('load', onLoad, { once: true });
    image.addEventListener('error', onError, { once: true });
  });
}

export function waitForTourmalineCatalogPreviewReady(preview) {
  if (!preview || preview.layers?.length !== TOURMALINE_VISUAL_IMAGES.length) return Promise.resolve(false);
  return Promise.all(preview.layers.map((image) => waitForImageReady(image)))
    .then((readyStates) => readyStates.every(Boolean));
}

export function createTourmalineCatalogPreviewController(preview, timerApi = window) {
  const root = preview?.root;
  const layers = preview?.layers;
  if (!root || !Array.isArray(layers) || layers.length !== TOURMALINE_VISUAL_IMAGES.length) return null;

  let currentIndex = 0;
  let pendingTimer = null;
  let stopped = false;

  const setVisibleLayer = (visibleIndex) => {
    layers.forEach((layer, index) => {
      layer.style.opacity = index === visibleIndex ? '1' : '0';
    });
    root.dataset.tourmalineCatalogActiveIndex = String(visibleIndex);
  };

  const stop = () => {
    stopped = true;
    if (pendingTimer !== null) timerApi.clearTimeout(pendingTimer);
    pendingTimer = null;
  };

  const scheduleNextTransition = () => {
    pendingTimer = timerApi.setTimeout(() => {
      pendingTimer = null;
      if (stopped || !root.isConnected) {
        stop();
        return;
      }

      const nextIndex = (currentIndex + 1) % TOURMALINE_VISUAL_IMAGES.length;
      setVisibleLayer(nextIndex);

      pendingTimer = timerApi.setTimeout(() => {
        pendingTimer = null;
        if (stopped || !root.isConnected) {
          stop();
          return;
        }
        currentIndex = nextIndex;
        scheduleNextTransition();
      }, TOURMALINE_CATALOG_FADE_MS);
    }, TOURMALINE_CATALOG_HOLD_MS);
  };

  setVisibleLayer(0);
  scheduleNextTransition();

  return {
    stop,
    getCurrentIndex: () => currentIndex,
    hasPendingTimer: () => pendingTimer !== null
  };
}
