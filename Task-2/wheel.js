const SVG_NS = "http://www.w3.org/2000/svg";

const CX = 220;
const CY = 220;
const INNER_BAND_R = 148;
const OUTER_BAND_R = 184;
const MID_BAND_R = (INNER_BAND_R + OUTER_BAND_R) / 2;
const LABEL_R = 128;
const TICK_COUNT = 100;

export function formatNumber(value) {
  return Number(value).toLocaleString("en-US");
}

function formatCompactLabel(value) {
  if (value >= 1000 && value % 1000 === 0) {
    return `${value / 1000}k`;
  }
  return String(value);
}

export function numberToAngle(value, min, max) {
  const count = max - min + 1;
  return ((value - min + 0.5) / count) * 360;
}

function rangeToAngles(low, high, min, max) {
  const count = max - min + 1;
  const start = ((low - min) / count) * 360;
  const end = ((high - min + 1) / count) * 360;
  return {
    start: Math.max(0, Math.min(360, start)),
    end: Math.max(0, Math.min(360, end)),
  };
}

function ensureMinArcSpan(start, end, minSpan = 2.8) {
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

function polarToCartesian(cx, cy, radius, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArcPath(cx, cy, radius, startAngle, endAngle) {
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

function describeSectorPath(cx, cy, innerR, outerR, startAngle, endAngle) {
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

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    node.setAttribute(key, String(value));
  }
  return node;
}

/**
 * Re-renders the SVG contents inside #wheelRotor to reflect the exact
 * eliminated numbers, remaining amber possible range, ticks, labels,
 * previous guess markers, latest guess marker, and secret reveal marker.
 */
export function renderWheel(rotorEl, state) {
  const {
    min,
    max,
    labelStep,
    possibleLow,
    possibleHigh,
    latestGuess,
    guesses,
    status,
    secretNumber,
  } = state;

  const isWon = status === "won";
  const isLost = status === "lost";
  const hasNarrowed = possibleLow > min || possibleHigh < max;

  const frag = document.createDocumentFragment();

  // Base dark ring representing eliminated numbers
  frag.appendChild(
    el("circle", {
      cx: CX,
      cy: CY,
      r: MID_BAND_R,
      fill: "#171d29",
      stroke: "#273142",
      "stroke-width": OUTER_BAND_R - INNER_BAND_R,
    })
  );

  // Subtle guide circles
  frag.appendChild(
    el("circle", {
      cx: CX,
      cy: CY,
      r: INNER_BAND_R,
      fill: "none",
      stroke: "#364259",
      "stroke-width": 1.6,
    })
  );
  frag.appendChild(
    el("circle", {
      cx: CX,
      cy: CY,
      r: OUTER_BAND_R,
      fill: "none",
      stroke: "#364259",
      "stroke-width": 1.6,
    })
  );

  // Active remaining possible range sector
  const rawAngles = rangeToAngles(possibleLow, possibleHigh, min, max);
  const visAngles = ensureMinArcSpan(rawAngles.start, rawAngles.end, isWon ? 3.6 : 2.8);

  if (!isLost) {
    const sectorPath = describeSectorPath(
      CX,
      CY,
      INNER_BAND_R,
      OUTER_BAND_R,
      visAngles.start,
      visAngles.end
    );
    const rimPath = describeArcPath(
      CX,
      CY,
      MID_BAND_R,
      visAngles.start,
      visAngles.end
    );

    if (sectorPath) {
      frag.appendChild(
        el("path", {
          d: sectorPath,
          fill: isWon ? "url(#winRangeGrad)" : "url(#activeRangeGrad)",
          "fill-opacity": isWon ? 0.85 : 0.42,
          "fill-rule": "evenodd",
        })
      );
    }

    if (rimPath) {
      frag.appendChild(
        el("path", {
          d: rimPath,
          fill: "none",
          stroke: isWon ? "#4ade80" : "#fbbf24",
          "stroke-opacity": isWon ? 1 : 0.85,
          "stroke-width": isWon ? 6 : 3,
          "stroke-linecap": "butt",
        })
      );
    }
  }

  // Exact cutoff boundary lines when narrowed
  if (hasNarrowed && !isWon && !isLost) {
    for (const edgeAngle of [rawAngles.start, rawAngles.end]) {
      const p1 = polarToCartesian(CX, CY, INNER_BAND_R - 4, edgeAngle);
      const p2 = polarToCartesian(CX, CY, OUTER_BAND_R + 4, edgeAngle);
      frag.appendChild(
        el("line", {
          x1: p1.x,
          y1: p1.y,
          x2: p2.x,
          y2: p2.y,
          stroke: "#fef3c7",
          "stroke-width": 2.8,
          "stroke-linecap": "square",
        })
      );
    }
  }

  // 100 radial scale ticks colored by active vs eliminated
  const tickGroup = el("g");
  const stepValue = (max - min + 1) / TICK_COUNT;
  for (let i = 0; i < TICK_COUNT; i += 1) {
    const value = Math.round(min + (i + 0.5) * stepValue);
    const angle = ((i + 0.5) / TICK_COUNT) * 360;
    const isMajor = (i + 1) % 10 === 0;
    const innerR = isMajor ? 186 : 189;
    const outerR = isMajor ? 202 : 196;
    const p1 = polarToCartesian(CX, CY, innerR, angle);
    const p2 = polarToCartesian(CX, CY, outerR, angle);
    const inRange = value >= possibleLow && value <= possibleHigh;
    const isEliminated = !inRange || isLost;

    tickGroup.appendChild(
      el("line", {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        stroke:
          isWon && inRange
            ? "#4ade80"
            : isEliminated
            ? "#364259"
            : isMajor
            ? "#fef08a"
            : "#f59e0b",
        "stroke-opacity": isEliminated ? 0.6 : isMajor ? 1 : 0.85,
        "stroke-width": isMajor ? 2.6 : 1.5,
        "stroke-linecap": "square",
      })
    );
  }
  frag.appendChild(tickGroup);

  // Subtle previous guess dots along the outer rim
  if (guesses.length > 1) {
    const dotsGroup = el("g");
    for (let i = 1; i < guesses.length; i += 1) {
      const g = guesses[i];
      const angle = numberToAngle(g.value, min, max);
      const pos = polarToCartesian(CX, CY, OUTER_BAND_R + 4, angle);
      dotsGroup.appendChild(
        el("circle", {
          cx: pos.x,
          cy: pos.y,
          r: 3.4,
          fill: g.direction === "low" ? "#38bdf8" : "#fbbf24",
          "fill-opacity": 0.8,
          stroke: "#141923",
          "stroke-width": 1,
        })
      );
    }
    frag.appendChild(dotsGroup);
  }

  // Numerical interval labels around the circumference
  const labelsGroup = el("g");
  for (let v = labelStep; v <= max; v += labelStep) {
    const angle = numberToAngle(v, min, max);
    const pos = polarToCartesian(CX, CY, LABEL_R, angle);
    const inRange = v >= possibleLow && v <= possibleHigh;
    const nearSecret =
      (isWon || isLost) &&
      secretNumber !== null &&
      Math.abs(v - secretNumber) < labelStep / 2;

    const textNode = el("text", {
      x: pos.x,
      y: pos.y,
      "text-anchor": "middle",
      "dominant-baseline": "central",
      transform: `rotate(${angle} ${pos.x} ${pos.y})`,
      fill:
        nearSecret && isWon
          ? "#4ade80"
          : nearSecret && isLost
          ? "#f87171"
          : inRange && !isLost
          ? "#eef2f6"
          : "#566680",
      "font-size": 10.5,
      "font-weight": inRange && !isLost ? 700 : 400,
      "font-family": "'Silkscreen', monospace",
    });
    textNode.textContent = formatCompactLabel(v);
    labelsGroup.appendChild(textNode);
  }
  frag.appendChild(labelsGroup);

  // Latest guessed number bright marker
  if (latestGuess !== null) {
    const angle = numberToAngle(latestGuess, min, max);
    const inner = polarToCartesian(CX, CY, INNER_BAND_R - 6, angle);
    const outer = polarToCartesian(CX, CY, OUTER_BAND_R + 10, angle);
    const dot = polarToCartesian(CX, CY, MID_BAND_R, angle);
    const color = isWon ? "#4ade80" : "#38bdf8";

    const markerGroup = el("g");
    markerGroup.appendChild(
      el("line", {
        x1: inner.x,
        y1: inner.y,
        x2: outer.x,
        y2: outer.y,
        stroke: color,
        "stroke-width": 4.2,
        "stroke-linecap": "square",
      })
    );
    markerGroup.appendChild(
      el("circle", {
        cx: dot.x,
        cy: dot.y,
        r: 6,
        fill: color,
        stroke: "#141923",
        "stroke-width": 2,
      })
    );
    frag.appendChild(markerGroup);
  }

  // Revealed secret marker on loss
  if (isLost && secretNumber !== null) {
    const angle = numberToAngle(secretNumber, min, max);
    const inner = polarToCartesian(CX, CY, INNER_BAND_R - 8, angle);
    const outer = polarToCartesian(CX, CY, OUTER_BAND_R + 12, angle);
    const dot = polarToCartesian(CX, CY, MID_BAND_R, angle);

    const secretGroup = el("g");
    secretGroup.appendChild(
      el("line", {
        x1: inner.x,
        y1: inner.y,
        x2: outer.x,
        y2: outer.y,
        stroke: "#4ade80",
        "stroke-width": 4.6,
        "stroke-linecap": "square",
      })
    );
    secretGroup.appendChild(
      el("circle", {
        cx: dot.x,
        cy: dot.y,
        r: 7,
        fill: "#4ade80",
        stroke: "#141923",
        "stroke-width": 2.5,
      })
    );
    frag.appendChild(secretGroup);
  }

  rotorEl.replaceChildren(frag);
}
