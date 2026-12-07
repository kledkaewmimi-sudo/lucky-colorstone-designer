import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const source = await readFile(new URL('../tourmaline-visuals.js', import.meta.url), 'utf8');
const appSource = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const cssSource = await readFile(new URL('../index.css', import.meta.url), 'utf8');
const previewModule = await readFile(new URL('../tourmaline-catalog-preview.js', import.meta.url), 'utf8');
const stones = JSON.parse(fs.readFileSync(new URL('../data/stones.json', import.meta.url), 'utf8'));

const {
  TOURMALINE_CATALOG_FADE_MS,
  TOURMALINE_CATALOG_HOLD_MS,
  TOURMALINE_STONE_ID,
  TOURMALINE_VISUAL_IMAGES,
  advanceTourmalineCatalogSchedulerState,
  createTourmalineCatalogSchedulerState,
  getTourmalineVisualImage,
  validateTourmalineCatalogSchedulerSequence
} = await import(`data:text/javascript,${encodeURIComponent(source)}`);

const {
  createTourmalineCatalogPreview,
  createTourmalineCatalogPreviewController,
  waitForTourmalineCatalogPreviewReady
} = await import(`data:text/javascript,${encodeURIComponent(`${source}\n${previewModule.replace(/\r\n/g, '\n').replace(/import[\s\S]*?from '\.\/tourmaline-visuals\.js';\n/, '')}`)}`);

class FakeTimers {
  constructor() {
    this.now = 0;
    this.nextId = 1;
    this.tasks = new Map();
  }

  setTimeout(callback, delay) {
    const id = this.nextId++;
    this.tasks.set(id, { callback, at: this.now + delay });
    return id;
  }

  clearTimeout(id) {
    this.tasks.delete(id);
  }

  advance(milliseconds) {
    const target = this.now + milliseconds;
    while (true) {
      const next = [...this.tasks.entries()]
        .filter(([, task]) => task.at <= target)
        .sort(([, left], [, right]) => left.at - right.at)[0];
      if (!next) break;
      const [id, task] = next;
      this.tasks.delete(id);
      this.now = task.at;
      task.callback();
    }
    this.now = target;
  }
}

function createFakeTourmalineCard() {
  const pinkImage = {
    className: 'stone-img', dataset: {}, style: {}, src: '', alt: 'Tourmaline', complete: true, naturalWidth: 1254,
    setAttribute() {}
  };
  const container = {
    children: [pinkImage],
    querySelector: (selector) => selector === 'img.stone-img' ? pinkImage : null,
    appendChild: (element) => container.children.push(element)
  };
  const card = {
    dataset: {}, isConnected: true,
    ownerDocument: {
      createElement: () => ({
        className: '', dataset: {}, style: {}, src: '', alt: '', complete: true, naturalWidth: 1254,
        setAttribute() {}
      })
    },
    querySelector: (selector) => selector === '.stone-img-container' ? container : null
  };
  return { card, container };
}

function visibleLayerIndex(layers) {
  return layers.findIndex((layer) => layer.style.opacity === '1');
}

test('Tourmaline uses one catalog ID with three distinct variant images', () => {
  const record = stones.find((stone) => stone.id === TOURMALINE_STONE_ID);
  assert.ok(record);
  assert.equal(record.id, 'faceted_pink_tourmaline');
  assert.equal(record.name, 'Faceted Tourmaline');
  assert.equal(record.image, 'assets/2mm/tourmaline-pink.webp');
  assert.deepEqual(record.sizes, [2]);
  assert.equal(Number(record.p2), 10);
  assert.equal(TOURMALINE_VISUAL_IMAGES.length, 3);
  assert.deepEqual(TOURMALINE_VISUAL_IMAGES, [
    'assets/2mm/tourmaline-pink.webp',
    'assets/2mm/tourmaline-green.webp',
    'assets/2mm/tourmaline-black.webp'
  ]);
  assert.equal(new Set(TOURMALINE_VISUAL_IMAGES).size, 3);
  TOURMALINE_VISUAL_IMAGES.forEach((relativePath) => {
    assert.ok(fs.existsSync(new URL(`../${relativePath}`, import.meta.url)), relativePath);
  });
});

test('Replacement image mapping keeps the six existing IDs and the separate Pink-Blue asset', () => {
  const expected = {
    faceted_black_obsidian: 'assets/2mm/black-obsidian.webp',
    faceted_blue_green_agate: 'assets/2mm/blue-green-agate.webp',
    faceted_citrine: 'assets/2mm/citrine.webp',
    faceted_garnet: 'assets/2mm/garnet.webp',
    faceted_rainbow_opal: 'assets/2mm/opal.webp',
    faceted_rhodonite: 'assets/2mm/rhodonite.webp'
  };
  Object.entries(expected).forEach(([id, image]) => {
    const record = stones.find((stone) => stone.id === id);
    assert.ok(record, id);
    assert.equal(record.image, image);
    assert.deepEqual(record.sizes, [2]);
    assert.equal(Number(record.p2), 10);
    assert.ok(fs.existsSync(new URL(`../${image}`, import.meta.url)), image);
  });
  const pinkBlue = stones.find((stone) => stone.id === 'faceted_bi_color_tourmaline');
  assert.equal(pinkBlue.image, 'assets/2mm/pink-blue-tourmaline.webp');
  assert.ok(!TOURMALINE_VISUAL_IMAGES.includes(pinkBlue.image));
});

test('Tourmaline scheduler cycles Pink, Green, Black with the Beryl timing contract', () => {
  assert.deepEqual(createTourmalineCatalogSchedulerState(), { currentIndex: 0, phase: 'hold' });
  assert.equal(getTourmalineVisualImage(0), 'assets/2mm/tourmaline-pink.webp');
  assert.equal(getTourmalineVisualImage(1), 'assets/2mm/tourmaline-green.webp');
  assert.equal(getTourmalineVisualImage(2), 'assets/2mm/tourmaline-black.webp');
  assert.equal(getTourmalineVisualImage(3), 'assets/2mm/tourmaline-pink.webp');

  let state = createTourmalineCatalogSchedulerState();
  state = advanceTourmalineCatalogSchedulerState(state);
  assert.deepEqual(state.transition, {
    from: 'assets/2mm/tourmaline-pink.webp',
    to: 'assets/2mm/tourmaline-green.webp'
  });
  state = advanceTourmalineCatalogSchedulerState(state);
  assert.deepEqual(state.transition, {
    from: 'assets/2mm/tourmaline-green.webp',
    to: 'assets/2mm/tourmaline-black.webp'
  });

  const diagnostic = validateTourmalineCatalogSchedulerSequence(3);
  assert.deepEqual(diagnostic.sequence, Array.from({ length: 9 }, (_, index) => TOURMALINE_VISUAL_IMAGES[index % 3]));
  assert.deepEqual(diagnostic.holdDurations, Array(9).fill(TOURMALINE_CATALOG_HOLD_MS));
  assert.deepEqual(diagnostic.fadeDurations, Array(9).fill(TOURMALINE_CATALOG_FADE_MS));
});

test('Tourmaline catalog preview uses three permanent layers and starts on Pink', async () => {
  assert.match(cssSource, /\.beryl-catalog-image,\s*\.tourmaline-catalog-image\s*\{[\s\S]*?position: absolute;[\s\S]*?opacity: 0/);
  const { card, container } = createFakeTourmalineCard();
  const preview = createTourmalineCatalogPreview(card);
  const timers = new FakeTimers();
  const controller = createTourmalineCatalogPreviewController(preview, timers);

  assert.ok(preview);
  assert.equal(container.children.length, 3);
  assert.deepEqual(preview.layers.map((layer) => layer.src), TOURMALINE_VISUAL_IMAGES);
  assert.deepEqual(preview.layers.map((layer) => layer.style.opacity), ['1', '0', '0']);
  assert.equal(card.dataset.tourmalineCatalogCard, 'true');
  assert.equal(await waitForTourmalineCatalogPreviewReady(preview), true);

  timers.advance(TOURMALINE_CATALOG_HOLD_MS);
  assert.equal(visibleLayerIndex(preview.layers), 1);
  timers.advance(TOURMALINE_CATALOG_FADE_MS);
  timers.advance(TOURMALINE_CATALOG_HOLD_MS);
  assert.equal(visibleLayerIndex(preview.layers), 2);
  timers.advance(TOURMALINE_CATALOG_FADE_MS + TOURMALINE_CATALOG_HOLD_MS);
  assert.equal(visibleLayerIndex(preview.layers), 0);
  assert.equal(controller.hasPendingTimer(), true);
  controller.stop();
  assert.equal(controller.hasPendingTimer(), false);
});

test('App wires Tourmaline into catalog and bracelet without changing Beryl or Pink-Blue', () => {
  assert.match(appSource, /TOURMALINE_STONE_ID, getTourmalineVisualImage/);
  assert.match(appSource, /stone\.id === TOURMALINE_STONE_ID[\s\S]*?getTourmalineVisualImage\(0\)/);
  assert.match(appSource, /createTourmalineCatalogPreview\(card\)/);
  assert.match(appSource, /waitForTourmalineCatalogPreviewReady\(tourmalineCatalogPreview\)/);
  assert.match(appSource, /item\.stoneId === TOURMALINE_STONE_ID[\s\S]*?getTourmalineVisualImage\(tourmalineOccurrenceIndex\+\+\)/);
  assert.match(appSource, /stopTourmalineCatalogRotation\(\)/);

  const biColor = stones.find((stone) => stone.id === 'faceted_bi_color_tourmaline');
  assert.equal(biColor.image, 'assets/2mm/pink-blue-tourmaline.webp');
  assert.equal(biColor.nameTh, 'ทัวร์มาลีนสองสี 2 มิล');
  assert.match(appSource, /BERYL_STONE_ID/);
  assert.match(appSource, /getBerylVisualImage\(berylOccurrenceIndex\+\+\)/);
});
