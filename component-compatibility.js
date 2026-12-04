const LEGACY_BEAD_SIZES = Object.freeze([4, 6, 10]);
const SUPPORTED_BEAD_SIZES = Object.freeze([2, 4, 6, 10]);

export function normalizeCompatibleBeadSizes(value) {
  if (!Array.isArray(value)) return null;
  return [...new Set(value.map(Number).filter((size) => SUPPORTED_BEAD_SIZES.includes(size)))];
}

export function isComponentCompatibleWithBeadSize(item, beadSize) {
  if (!item || typeof item !== 'object') return false;
  const size = Number(beadSize);
  if (!SUPPORTED_BEAD_SIZES.includes(size)) return false;

  const declared = item.compatibleBeadSizes
    ?? item.compatible_sizes_mm
    ?? item.compatibility?.beadSizes
    ?? item.business?.compatibleBeadSizes;
  if (Array.isArray(declared)) {
    return normalizeCompatibleBeadSizes(declared).includes(size);
  }

  // Legacy charms/spacers remain compatible with existing bead sizes only.
  // 2mm is opt-in: a catalog item must explicitly declare that it fits.
  return LEGACY_BEAD_SIZES.includes(size);
}
