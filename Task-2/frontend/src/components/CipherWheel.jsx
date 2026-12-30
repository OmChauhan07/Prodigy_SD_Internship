import {
  CX,
  CY,
  INNER_BAND_R,
  LABEL_R,
  MID_BAND_R,
  OUTER_BAND_R,
  TICK_COUNT,
  describeArcPath,
  describeSectorPath,
  ensureMinArcSpan,
  formatCompactLabel,
  formatNumber,
  numberToAngle,
  polarToCartesian,
  rangeToAngles,
} from "../utils/wheelMath";

export default function CipherWheel({
  min,
  max,
  labelStep,
  possibleLow,
  possibleHigh,
  latestGuess,
  guesses,
  status,
  secretNumber,
  rotation,
  instantReset,
  isSpinning,
}) {
  const isWon = status === "won";
  const isLost = status === "lost";
  const isGameOver = isWon || isLost;
  const hasNarrowed = possibleLow > min || possibleHigh < max;

  const pointerColor = isWon ? "#4ade80" : isLost ? "#f87171" : "#38bdf8";
  const rawAngles = rangeToAngles(possibleLow, possibleHigh, min, max);
  const visAngles = ensureMinArcSpan(rawAngles.start, rawAngles.end, isWon ? 3.6 : 2.8);

  const sectorPath = !isLost
    ? describeSectorPath(CX, CY, INNER_BAND_R, OUTER_BAND_R, visAngles.start, visAngles.end)
    : "";
  const rimPath = !isLost
    ? describeArcPath(CX, CY, MID_BAND_R, visAngles.start, visAngles.end)
    : "";

  const ticks = [];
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
    ticks.push({ i, p1, p2, inRange, isEliminated, isMajor });
  }

  const labels = [];
  for (let v = labelStep; v <= max; v += labelStep) {
    const angle = numberToAngle(v, min, max);
    const pos = polarToCartesian(CX, CY, LABEL_R, angle);
    const inRange = v >= possibleLow && v <= possibleHigh;
    const nearSecret =
      isGameOver && secretNumber !== null && Math.abs(v - secretNumber) < labelStep / 2;
    labels.push({ v, angle, pos, inRange, nearSecret });
  }

  const remainingCount = Math.max(0, possibleHigh - possibleLow + 1);
  const totalCount = max - min + 1;
  const pct = ((remainingCount / totalCount) * 100).toFixed(
    remainingCount < totalCount / 100 ? 2 : 0
  );

  const hubLabel = isWon
    ? "Code Cracked"
    : isLost
    ? "Secret Number"
    : isSpinning
    ? "Spinning…"
    : latestGuess !== null
    ? "Latest Guess"
    : "Ready";

  const hubNumber = isLost
    ? formatNumber(secretNumber)
    : latestGuess !== null
    ? formatNumber(latestGuess)
    : "—";

  return (
    <div className="wheel-section">
      <div className="wheel-wrap">
        {isWon && <div className="win-ring" aria-hidden="true" />}

        <div
          className={[
            "wheel-pointer",
            isWon ? "won" : isLost ? "lost" : "",
            isSpinning ? "spinning" : "",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-hidden="true"
        >
          <svg width="32" height="34" viewBox="0 0 32 34">
            <path
              d="M16 32L3 6C2.2 4.3 3.4 2.5 5.3 2.5H26.7C28.6 2.5 29.8 4.3 29 6L16 32Z"
              fill={pointerColor}
              stroke="#141923"
              strokeWidth="2"
            />
            <circle cx="16" cy="10" r="3" fill="#141923" />
          </svg>
        </div>

        <svg
          viewBox="0 0 440 440"
          className="wheel-svg"
          role="img"
          aria-label={`Spinning number wheel from ${formatNumber(min)} to ${formatNumber(max)}. Remaining possible range: ${formatNumber(possibleLow)} to ${formatNumber(possibleHigh)}.`}
        >
          <defs>
            <linearGradient id="activeRangeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#d97706" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
            <linearGradient id="winRangeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#4ade80" />
            </linearGradient>
          </defs>

          <circle cx={CX} cy={CY} r={211} fill="none" stroke="#364259" strokeWidth={3} />

          <g
            className={`wheel-rotor ${instantReset ? "instant" : ""}`}
            style={{ transform: `rotate(${rotation}deg)` }}
          >
            <circle
              cx={CX}
              cy={CY}
              r={MID_BAND_R}
              fill="#171d29"
              stroke="#273142"
              strokeWidth={OUTER_BAND_R - INNER_BAND_R}
            />
            <circle cx={CX} cy={CY} r={INNER_BAND_R} fill="none" stroke="#364259" strokeWidth={1.6} />
            <circle cx={CX} cy={CY} r={OUTER_BAND_R} fill="none" stroke="#364259" strokeWidth={1.6} />

            {sectorPath && (
              <path
                d={sectorPath}
                fill={isWon ? "url(#winRangeGrad)" : "url(#activeRangeGrad)"}
                fillOpacity={isWon ? 0.85 : 0.42}
                fillRule="evenodd"
              />
            )}

            {rimPath && (
              <path
                d={rimPath}
                fill="none"
                stroke={isWon ? "#4ade80" : "#fbbf24"}
                strokeOpacity={isWon ? 1 : 0.85}
                strokeWidth={isWon ? 6 : 3}
                strokeLinecap="butt"
              />
            )}

            {hasNarrowed &&
              !isWon &&
              !isLost &&
              [rawAngles.start, rawAngles.end].map((edgeAngle) => {
                const p1 = polarToCartesian(CX, CY, INNER_BAND_R - 4, edgeAngle);
                const p2 = polarToCartesian(CX, CY, OUTER_BAND_R + 4, edgeAngle);
                return (
                  <line
                    key={edgeAngle}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="#fef3c7"
                    strokeWidth={2.8}
                    strokeLinecap="square"
                  />
                );
              })}

            <g>
              {ticks.map(({ i, p1, p2, inRange, isEliminated, isMajor }) => (
                <line
                  key={i}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={
                    isWon && inRange
                      ? "#4ade80"
                      : isEliminated
                      ? "#364259"
                      : isMajor
                      ? "#fef08a"
                      : "#f59e0b"
                  }
                  strokeOpacity={isEliminated ? 0.6 : isMajor ? 1 : 0.85}
                  strokeWidth={isMajor ? 2.6 : 1.5}
                  strokeLinecap="square"
                />
              ))}
            </g>

            {guesses.length > 1 && (
              <g>
                {guesses.slice(1).map((g) => {
                  const angle = numberToAngle(g.value, min, max);
                  const pos = polarToCartesian(CX, CY, OUTER_BAND_R + 4, angle);
                  return (
                    <circle
                      key={`${g.attempt}-${g.value}`}
                      cx={pos.x}
                      cy={pos.y}
                      r={3.4}
                      fill={g.direction === "low" ? "#38bdf8" : "#fbbf24"}
                      fillOpacity={0.8}
                      stroke="#141923"
                      strokeWidth={1}
                    />
                  );
                })}
              </g>
            )}

            <g>
              {labels.map(({ v, angle, pos, inRange, nearSecret }) => (
                <text
                  key={v}
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`rotate(${angle} ${pos.x} ${pos.y})`}
                  fill={
                    nearSecret && isWon
                      ? "#4ade80"
                      : nearSecret && isLost
                      ? "#f87171"
                      : inRange && !isLost
                      ? "#eef2f6"
                      : "#566680"
                  }
                  fontSize={10.5}
                  fontWeight={inRange && !isLost ? 700 : 400}
                  fontFamily="'Silkscreen', monospace"
                >
                  {formatCompactLabel(v)}
                </text>
              ))}
            </g>

            {latestGuess !== null && (() => {
              const angle = numberToAngle(latestGuess, min, max);
              const inner = polarToCartesian(CX, CY, INNER_BAND_R - 6, angle);
              const outer = polarToCartesian(CX, CY, OUTER_BAND_R + 10, angle);
              const dot = polarToCartesian(CX, CY, MID_BAND_R, angle);
              const color = isWon ? "#4ade80" : "#38bdf8";
              return (
                <g>
                  <line
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    stroke={color}
                    strokeWidth={4.2}
                    strokeLinecap="square"
                  />
                  <circle cx={dot.x} cy={dot.y} r={6} fill={color} stroke="#141923" strokeWidth={2} />
                </g>
              );
            })()}

            {isLost && secretNumber !== null && (() => {
              const angle = numberToAngle(secretNumber, min, max);
              const inner = polarToCartesian(CX, CY, INNER_BAND_R - 8, angle);
              const outer = polarToCartesian(CX, CY, OUTER_BAND_R + 12, angle);
              const dot = polarToCartesian(CX, CY, MID_BAND_R, angle);
              return (
                <g>
                  <line
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    stroke="#4ade80"
                    strokeWidth={4.6}
                    strokeLinecap="square"
                  />
                  <circle cx={dot.x} cy={dot.y} r={7} fill="#4ade80" stroke="#141923" strokeWidth={2.5} />
                </g>
              );
            })()}
          </g>
        </svg>

        <div className={`wheel-hub ${isWon ? "won" : isLost ? "lost" : ""}`}>
          <span className="hub-label">{hubLabel}</span>
          <span
            className={[
              "hub-number",
              isWon ? "won" : isLost ? "lost" : latestGuess !== null ? "has-value" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {hubNumber}
          </span>
          <span className="hub-range">
            {isWon
              ? "Exact match"
              : isLost
              ? "No tries left"
              : `${formatNumber(possibleLow)}–${formatNumber(possibleHigh)}`}
          </span>
          {!isGameOver && <span className="hub-percent">{pct}% left</span>}
        </div>
      </div>

      <div className="wheel-legend">
        <span className="legend-item">
          <span className="legend-dot dot-possible" />
          Possible
        </span>
        <span className="legend-item">
          <span className="legend-dot dot-eliminated" />
          Eliminated
        </span>
        <span className="legend-item">
          <span className="legend-dot dot-latest" />
          Latest Guess
        </span>
        {isGameOver && (
          <span className="legend-item">
            <span className="legend-dot dot-secret" />
            Secret
          </span>
        )}
      </div>
    </div>
  );
}
