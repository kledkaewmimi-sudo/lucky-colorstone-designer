import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { getStonePriceForSize, mergeTwoMmFacetedCatalogRecords } from '../data.js';

const stones = JSON.parse(fs.readFileSync(new URL('../data/stones.json', import.meta.url), 'utf8'));
const faceted = stones.filter((stone) => Array.isArray(stone.sizes) && stone.sizes.map(Number).includes(2));

test('UAT fixture includes all 8 faceted 2mm catalog records', () => {
  assert.equal(faceted.length, 8);
  assert.ok(faceted.every((stone) => stone.sizes.length === 1 && Number(stone.sizes[0]) === 2));
  assert.ok(faceted.every((stone) => Number(stone.p2) === 10));
  assert.ok(faceted.every((stone) => String(stone.image).startsWith('assets/2mm/')));
  assert.ok(faceted.some((stone) => stone.id === 'faceted_rhodonite' && stone.image === 'assets/2mm/rhodonite.webp'));
});

test('2mm catalog pricing uses p2 and never falls through to p6', () => {
  const item = faceted[0];
  assert.equal(getStonePriceForSize(item, 2), 10);
  assert.equal(getStonePriceForSize({ sizes: [2], p6: 99 }, 2), 0);
});

test('API catalog refresh cannot remove the bundled fixed 2mm faceted records', () => {
  const legacyApiRecords = stones.filter((stone) => !faceted.some((twoMm) => twoMm.id === stone.id));
  const merged = mergeTwoMmFacetedCatalogRecords(legacyApiRecords, stones);
  const mergedFaceted = merged.filter((stone) => Array.isArray(stone.sizes) && stone.sizes.map(Number).includes(2));
  assert.equal(mergedFaceted.length, 8);
  assert.ok(faceted.every((stone) => merged.some((candidate) => candidate.id === stone.id)));
});

test('bundled 2mm data fills missing p2/image fields without overriding authoritative API stock', () => {
  const bundled = faceted[0];
  const apiRecord = {
    id: bundled.id,
    name: 'API name',
    nameTh: 'ชื่อจาก API',
    sizes: [4, 6, 10],
    stockQty: 3,
    inStock: true,
    p4: 40
  };
  const [merged] = mergeTwoMmFacetedCatalogRecords([apiRecord], [bundled]);
  assert.deepEqual(merged.sizes, [4, 6, 10, 2]);
  assert.equal(merged.p2, bundled.p2);
  assert.equal(merged.image, bundled.image);
  assert.equal(merged.stockQty, 3);
  assert.equal(merged.name, 'API name');
  assert.equal(merged.nameTh, 'ชื่อจาก API');
});

test('authoritative API 2mm pricing and stock win over bundled fallback values', () => {
  const bundled = faceted[0];
  const apiRecord = { ...bundled, p2: 25, stockQty: 0, outOfStockDisplayMode: 'sold_out' };
  const [merged] = mergeTwoMmFacetedCatalogRecords([apiRecord], [bundled]);
  assert.equal(merged.p2, 25);
  assert.equal(merged.stockQty, 0);
  assert.equal(merged.outOfStockDisplayMode, 'sold_out');
});
