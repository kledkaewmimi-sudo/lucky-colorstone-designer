export const TOURMALINE_STONE_ID = 'faceted_pink_tourmaline';
export const TOURMALINE_VISUAL_IMAGES = Object.freeze([
  'assets/2mm/tourmaline-pink.webp',
  'assets/2mm/tourmaline-green.webp',
  'assets/2mm/tourmaline-black.webp'
]);
export const TOURMALINE_CATALOG_HOLD_MS = 2000;
export const TOURMALINE_CATALOG_FADE_MS = 400;

export function getTourmalineVisualImage(occurrenceIndex = 0) {
  return TOURMALINE_VISUAL_IMAGES[occurrenceIndex % TOURMALINE_VISUAL_IMAGES.length];
}

export function createTourmalineCatalogSchedulerState() {
  return { currentIndex: 0, phase: 'hold' };
}

export function advanceTourmalineCatalogSchedulerState(state = createTourmalineCatalogSchedulerState()) {
  const currentIndex = Number(state.currentIndex) || 0;
  return {
    currentIndex: (currentIndex + 1) % TOURMALINE_VISUAL_IMAGES.length,
    phase: 'hold',
    transition: {
      from: getTourmalineVisualImage(currentIndex),
      to: getTourmalineVisualImage(currentIndex + 1)
    }
  };
}

export function validateTourmalineCatalogSchedulerSequence(loopCount = 2) {
  if (TOURMALINE_VISUAL_IMAGES.length !== 3) {
    throw new Error('Tourmaline catalog animation requires exactly three images.');
  }
  const sequence = Array.from({ length: loopCount * TOURMALINE_VISUAL_IMAGES.length }, (_, index) => (
    getTourmalineVisualImage(index)
  ));
  return {
    sequence,
    holdDurations: sequence.map(() => TOURMALINE_CATALOG_HOLD_MS),
    fadeDurations: sequence.map(() => TOURMALINE_CATALOG_FADE_MS)
  };
}
