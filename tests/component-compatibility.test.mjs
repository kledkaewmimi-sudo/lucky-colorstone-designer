import assert from 'node:assert/strict';
import test from 'node:test';
import { isComponentCompatibleWithBeadSize, normalizeCompatibleBeadSizes } from '../component-compatibility.js';

test('legacy catalog components keep existing 4/6/10mm compatibility but not 2mm', () => {
  const legacy = { id: 'legacy-charm' };
  assert.equal(isComponentCompatibleWithBeadSize(legacy, 4), true);
  assert.equal(isComponentCompatibleWithBeadSize(legacy, 6), true);
  assert.equal(isComponentCompatibleWithBeadSize(legacy, 10), true);
  assert.equal(isComponentCompatibleWithBeadSize(legacy, 2), false);
});

test('2mm compatibility requires an explicit supported-size declaration', () => {
  assert.equal(isComponentCompatibleWithBeadSize({ id: 'not-ready' }, 2), false);
  assert.equal(isComponentCompatibleWithBeadSize({ id: 'ready', compatibleBeadSizes: [2] }, 2), true);
  assert.equal(isComponentCompatibleWithBeadSize({ id: 'mixed', compatibility: { beadSizes: [4, 2] } }, 2), true);
  assert.equal(isComponentCompatibleWithBeadSize({ id: 'other', compatibleBeadSizes: [4, 6] }, 2), false);
});

test('compatibility metadata is normalized and deduplicated', () => {
  assert.deepEqual(normalizeCompatibleBeadSizes([2, '4', 4, 99, '6']), [2, 4, 6]);
  assert.equal(normalizeCompatibleBeadSizes(undefined), null);
});
