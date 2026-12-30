/**
 * Pure formatting helper for displaying converted temperature values.
 */
export function formatTemperature(value) {
  const rounded = Math.round(value * 100) / 100;
  const normalized = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
  return normalized.toFixed(2).replace(/\.?0+$/, "");
}
