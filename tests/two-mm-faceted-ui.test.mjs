import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const app = read('../app.js');
const css = read('../index.css');

test('Step 2 places 2mm after 4mm and uses the 4mm wrist preview', () => {
  assert.match(html, /data-bead-size="2"[^>]*aria-label="2mm"/);
  assert.match(html, /<h4>เจียระไน อย่างละเอียด<\/h4>/);
  assert.doesNotMatch(html, /เลือกได้เฉพาะหินเจียระไน 2 มม\./);
  assert.match(html, /data-bead-size="2"[\s\S]*?hand_04\.png/);
  assert.match(css, /#stepView2 \.bead-size-card\[data-bead-size="mixed"\] \{ order: 1; \}/);
  assert.match(css, /#stepView2 \.bead-size-card\[data-bead-size="10"\] \{ order: 2; \}/);
  assert.match(css, /#stepView2 \.bead-size-card\[data-bead-size="6"\] \{ order: 3; \}/);
  assert.match(css, /#stepView2 \.bead-size-card\[data-bead-size="4"\] \{ order: 4; \}/);
  assert.match(css, /#stepView2 \.bead-size-card\[data-bead-size="2"\] \{ order: 5; \}/);
});

test('Step 3 hides the redundant 2mm Faceted banner and card badge', () => {
  assert.doesNotMatch(html, /id="catalogModeBanner"/);
  assert.match(app, /badge: String\(State\.beadSize\) === '2' \? null/);
  assert.match(app, /nameTh: String\(stone\.nameTh/);
  assert.match(app, /titleTh: String\(stone\.nameTh \|\| ''\)\.replace\(\/\\s\*2\\s\*มิล/);
  assert.match(app, /'2': Object\.freeze\(\['stones'\]\)/);
});

test('selecting a 2mm stone adds a physical 2mm component to the bracelet renderer', () => {
  assert.match(app, /const placedSize = State\.beadSize === 'mixed' \? State\.mixedPlacingSize : parseInt\(State\.beadSize\)/);
  assert.match(app, /createStoneSelectionItem\(stoneId, placedSize, State\.uniqueCounter\)/);
  assert.match(app, /State\.selectedStones\.push\(newBead\)/);
  assert.match(app, /getComponentRenderImageUrl\(component\)/);
  assert.match(app, /group\.dataset\.imageFallback = 'color-faceted-bead'/);
});
