import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { getStonePriceForSize } from '../data.js';

const stones = JSON.parse(fs.readFileSync(new URL('../data/stones.json', import.meta.url), 'utf8'));
const faceted = stones.filter((stone) => Array.isArray(stone.sizes) && stone.sizes.map(Number).includes(2));

test('UAT fixture includes all 7 existing 2mm faceted catalog records', () => {
  assert.equal(faceted.length, 7);
  assert.ok(faceted.every((stone) => stone.sizes.length === 1 && Number(stone.sizes[0]) === 2));
  assert.ok(faceted.every((stone) => Number(stone.p2) === 10));
  assert.ok(faceted.every((stone) => String(stone.image).startsWith('assets/2mm/')));
});

test('2mm catalog pricing uses p2 and never falls through to p6', () => {
  const item = faceted[0];
  assert.equal(getStonePriceForSize(item, 2), 10);
  assert.equal(getStonePriceForSize({ sizes: [2], p6: 99 }, 2), 0);
});
