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

test('fixed 2mm designer exposes stones only and never shows mixed placement controls', () => {
  assert.match(app, /'2': Object\.freeze\(\['stones'\]\)/);
  assert.match(app, /function isStoneAvailableForCurrentBeadSize\(stone\)[\s\S]*?stoneSupportsSize\(stone, getCurrentBeadSizeMm\(\)\)/);
  assert.match(app, /DOM\.mixedSizeSelectorBar\.hidden = State\.beadSize !== MIXED_BEAD_SIZE_MODE/);
  assert.match(app, /function getCurrentBeadSizeMm\(\)[\s\S]*?return mode === MIXED_BEAD_SIZE_MODE[\s\S]*?: Number\(mode\)/);
});

test('fixed 2mm stone placement uses the selected fixed size, not the mixed placing size', () => {
  assert.match(app, /const placedSize = State\.beadSize === 'mixed' \? State\.mixedPlacingSize : parseInt\(State\.beadSize\)/);
  assert.match(app, /const newBead = createStoneSelectionItem\(stoneId, placedSize, State\.uniqueCounter\)/);
  assert.match(app, /State\.selectedStones\.push\(newBead\)/);
  assert.match(app, /supportedComponentLengthsMm: State\.beadSize === '2' \? \[2\] : \[4, 6, 10\]/);
});

test('fixed 2mm mode excludes charms and spacers from the designer categories', () => {
  assert.match(app, /'2': Object\.freeze\(\['stones'\]\)/);
  assert.match(app, /function getAllowedDesignerCategories\([\s\S]*?DESIGNER_CATEGORY_RULES_BY_BEAD_SIZE\[normalizedSize\]/);
  assert.match(app, /function ensureCurrentDesignMatchesBeadSize\([\s\S]*?removeInvalidDesignerItemsForBeadSize/);
});

test('designer stone cards never render missing catalog fields as the literal undefined', () => {
  assert.match(app, /thName\.textContent = String\(nameTh \?\? ''\)\.trim\(\) \|\| 'หินธรรมชาติ'/);
  assert.match(app, /enName\.textContent = String\(nameEn \?\? ''\)\.trim\(\) \|\| 'Natural Stone'/);
  assert.match(app, /priceTag\.textContent = String\(priceText \?\? ''\)\.trim\(\) \|\| '฿0'/);
  assert.doesNotMatch(app, /(?:thName|enName|priceTag)\.textContent = (?:nameTh|nameEn|priceText);/);
});

test('2mm size card uses a round faceted crystal icon and shows a NEW wrist-preview badge', () => {
  assert.match(html, /bead-size-hand-panel-2mm[\\s\\S]*?bead-size-new-badge[^>]*>ใหม่<\\/span>/);
  assert.match(css, /\\.bead-preview-faceted-2mm[\\s\\S]*?border-radius:\\s*50%/);
  assert.match(css, /\\.bead-size-new-badge[\\s\\S]*?position:\\s*absolute/);
});

test('missing 2mm stone thumbnails fall back to the standard stone image before placeholder', () => {
  assert.match(app, /const fallbackStone = dataAttributeName === 'stone-id'[\\s\\S]*?STONES\\.find\\(\\(entry\\) => entry\\.id === dataAttributeValue\\)/);
  assert.match(app, /img\\.dataset\\.standardImageFallback = '1'/);
  assert.match(app, /withCatalogImageVersion\\(fallbackImage, fallbackStone\\)/);
});
