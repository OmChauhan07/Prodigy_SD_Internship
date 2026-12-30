export const CX = 220;
export const CY = 220;
export const INNER_BAND_R = 148;
export const OUTER_BAND_R = 184;
export const MID_BAND_R = (INNER_BAND_R + OUTER_BAND_R) / 2;
export const LABEL_R = 128;
export const TICK_COUNT = 100;

export function formatNumber(value) {
  return Number(value).toLocaleString("en-US");
}

export function formatCompactLabel(value) {
  if (value >= 1000 && value % 1000 === 0) {
    return `${value / 1000}k`;
  }
  return String(value);
}

export function numberToAngle(value, min, max) {
  const count = max - min + 1;
  return ((value - min + 0.5) / count) * 360;
}

export function rangeToAngles(low, high, min, max) {
  const count = max - min + 1;
  const start = ((low - min) / count) * 360;
  const end = ((high - min + 1) / count) * 360;
  return {
    start: Math.max(0, Math.min(360, start)),
    end: Math.max(0, Math.min(360, end)),
  };
}

export function ensureMinArcSpan(start, end, minSpan = 2.8) {
  if (end - start >= minSpan) return { start, end };
  const mid = (start + end) / 2;
  let s = mid - minSpan / 2;
  let e = mid + minSpan / 2;
  if (s < 0) {
    e -= s;
    s = 0;
  }
  if (e > 360) {
    s -= e - 360;
    e = 360;
  }
  return { start: Math.max(0, s), end: Math.min(360, e) };
}

export function computeNextRotation(currentRotation, targetAngle, extraTurns = 1) {
  const desiredMod = ((-targetAngle % 360) + 360) % 360;
  const currentMod = ((currentRotation % 360) + 360) % 360;
  let delta = desiredMod - currentMod;
  if (delta < 0) delta += 360;
  return currentRotation + extraTurns * 360 + delta;
}

export function polarToCartesian(cx, cy, radius, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

export function describeArcPath(cx, cy, radius, startAngle, endAngle) {
  const span = Math.max(0, Math.min(360, endAngle - startAngle));
  if (span <= 0) return "";
  if (span >= 359.99) {
    const p1 = polarToCartesian(cx, cy, radius, 0);
    const p2 = polarToCartesian(cx, cy, radius, 180);
    return `M ${p1.x} ${p1.y} A ${radius} ${radius} 0 1 1 ${p2.x} ${p2.y} A ${radius} ${radius} 0 1 1 ${p1.x} ${p1.y}`;
  }
  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, endAngle);
  const largeArcFlag = span > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}

export function describeSectorPath(cx, cy, innerR, outerR, startAngle, endAngle) {
  const span = Math.max(0, Math.min(360, endAngle - startAngle));
  if (span <= 0) return "";
  if (span >= 359.99) {
    return `${describeArcPath(cx, cy, outerR, 0, 360)} ${describeArcPath(cx, cy, innerR, 0, 360)}`;
  }
  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArcFlag = span > 180 ? 1 : 0;
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${outerR} ${outerR} 0 ${largeArcFlag} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerR} ${innerR} 0 ${largeArcFlag} 0 ${innerStart.x} ${innerStart.y}`,
    "Z",
  ].join(" ");
}
