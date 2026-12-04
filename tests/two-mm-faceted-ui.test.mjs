import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../index.html');
const app = read('../app.js');

test('Step 2 exposes a dedicated 2mm Faceted option', () => {
  assert.match(html, /data-bead-size="2"[^>]*aria-label="2mm Faceted"/);
  assert.match(html, /2mm Faceted/);
});

test('Step 3 labels the 2mm catalog and keeps charm/spacer categories disabled', () => {
  assert.match(html, /id="catalogModeBanner"/);
  assert.match(app, /'2': Object\.freeze\(\['stones'\]\)/);
  assert.match(app, /isComponentCompatibleWithBeadSize\(charm, getCurrentBeadSizeMm\(\)\)/);
});
