/**
 * Temperature-to-visual-state mapping & smooth bidirectional transition engine.
 * Keeps the exact same living room window composition locked across all 7 states.
 */

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const VISUAL_STATES = [
    {
        id: "extreme-freezing",
        label: "Extreme Freezing",
        range: "−273°C to −30°C",
        description: "Thick frost, ice crystals, and icicles encase the frozen windowpane over snow-covered grounds.",
        max: -30,
    },
    {
        id: "freezing-cold",
        label: "Freezing Cold",
        range: "−30°C to 0°C",
        description: "Frost creeps steadily across the glass edges as snow settles under cool blue light.",
        max: 0,
    },
    {
        id: "cold",
        label: "Cold",
        range: "0°C to 12°C",
        description: "Water condensation beads and light fog gather along the cool, muted window glass.",
        max: 12,
    },
    {
        id: "comfortable",
        label: "Comfortable",
        range: "12°C to 25°C",
        description: "Clear glass looks into a warm, balanced living room bathed in calm interior light.",
        max: 25,
    },
    {
        id: "warm",
        label: "Warm",
        range: "25°C to 38°C",
        description: "Golden-orange sunlight and faint heat haze soften the dry afternoon air.",
        max: 38,
    },
    {
        id: "extreme-heat",
        label: "Extreme Heat",
        range: "38°C to 60°C",
        description: "Intense orange sunlight and shimmering heat distortion ripple across the window frame.",
        max: 60,
    },
    {
        id: "apocalyptic-heat",
        label: "Apocalyptic Heat",
        range: "60°C and above",
        description: "Blazing molten-glass reflections, softening panes, and rising embers overwhelm the view.",
        max: Infinity,
    },
];

// Continuous keyframes for smooth bidirectional interpolation between neighbouring states
const ENV_KEYFRAMES = [
    {
        temp: -273.15,
        ice: 1.0,
        cold: 0.0,
        heat: 0.0,
        brightness: 0.88,
        contrast: 1.12,
        saturate: 0.85,
        tintRgb: [130, 195, 255],
        tintAlpha: 0.22,
        fogAlpha: 0.14,
        frostGrow: 1.0,
        snowAlpha: 0.9,
        dewAlpha: 0.0,
        hazeAlpha: 0.0,
        emberAlpha: 0.0,
        warpScale: 0,
        accent: "#bae6fd",
    },
    {
        temp: -60,
        ice: 0.98,
        cold: 0.0,
        heat: 0.0,
        brightness: 0.92,
        contrast: 1.08,
        saturate: 0.92,
        tintRgb: [140, 200, 255],
        tintAlpha: 0.16,
        fogAlpha: 0.1,
        frostGrow: 0.62,
        snowAlpha: 0.72,
        dewAlpha: 0.0,
        hazeAlpha: 0.0,
        emberAlpha: 0.0,
        warpScale: 0,
        accent: "#93c5fd",
    },
    {
        temp: -30,
        ice: 0.82,
        cold: 0.25,
        heat: 0.0,
        brightness: 0.94,
        contrast: 1.04,
        saturate: 0.95,
        tintRgb: [120, 180, 240],
        tintAlpha: 0.13,
        fogAlpha: 0.08,
        frostGrow: 0.36,
        snowAlpha: 0.52,
        dewAlpha: 0.0,
        hazeAlpha: 0.0,
        emberAlpha: 0.0,
        warpScale: 0,
        accent: "#7dd3fc",
    },
    {
        temp: -5,
        ice: 0.32,
        cold: 0.75,
        heat: 0.0,
        brightness: 0.95,
        contrast: 1.02,
        saturate: 0.92,
        tintRgb: [105, 160, 215],
        tintAlpha: 0.12,
        fogAlpha: 0.12,
        frostGrow: 0.14,
        snowAlpha: 0.28,
        dewAlpha: 0.22,
        hazeAlpha: 0.0,
        emberAlpha: 0.0,
        warpScale: 0,
        accent: "#7dd3fc",
    },
    {
        temp: 0,
        ice: 0.14,
        cold: 0.92,
        heat: 0.0,
        brightness: 0.95,
        contrast: 1.01,
        saturate: 0.9,
        tintRgb: [110, 155, 195],
        tintAlpha: 0.1,
        fogAlpha: 0.16,
        frostGrow: 0.04,
        snowAlpha: 0.0,
        dewAlpha: 0.62,
        hazeAlpha: 0.0,
        emberAlpha: 0.0,
        warpScale: 0,
        accent: "#94c5e8",
    },
    {
        temp: 6,
        ice: 0.0,
        cold: 0.96,
        heat: 0.0,
        brightness: 0.96,
        contrast: 1.0,
        saturate: 0.9,
        tintRgb: [120, 150, 175],
        tintAlpha: 0.08,
        fogAlpha: 0.14,
        frostGrow: 0.0,
        snowAlpha: 0.0,
        dewAlpha: 0.88,
        hazeAlpha: 0.0,
        emberAlpha: 0.0,
        warpScale: 0,
        accent: "#a5c4d4",
    },
    {
        temp: 12,
        ice: 0.0,
        cold: 0.28,
        heat: 0.0,
        brightness: 0.99,
        contrast: 1.0,
        saturate: 0.98,
        tintRgb: [180, 190, 195],
        tintAlpha: 0.03,
        fogAlpha: 0.04,
        frostGrow: 0.0,
        snowAlpha: 0.0,
        dewAlpha: 0.24,
        hazeAlpha: 0.0,
        emberAlpha: 0.0,
        warpScale: 0,
        accent: "#e2e8f0",
    },
    {
        temp: 19,
        ice: 0.0,
        cold: 0.0,
        heat: 0.0,
        brightness: 1.0,
        contrast: 1.02,
        saturate: 1.04,
        tintRgb: [255, 224, 185],
        tintAlpha: 0.0,
        fogAlpha: 0.0,
        frostGrow: 0.0,
        snowAlpha: 0.0,
        dewAlpha: 0.0,
        hazeAlpha: 0.0,
        emberAlpha: 0.0,
        warpScale: 0,
        accent: "#fde68a",
    },
    {
        temp: 25,
        ice: 0.0,
        cold: 0.0,
        heat: 0.04,
        brightness: 1.02,
        contrast: 1.03,
        saturate: 1.08,
        tintRgb: [255, 195, 120],
        tintAlpha: 0.06,
        fogAlpha: 0.0,
        frostGrow: 0.0,
        snowAlpha: 0.0,
        dewAlpha: 0.0,
        hazeAlpha: 0.06,
        emberAlpha: 0.0,
        warpScale: 0,
        accent: "#fcd34d",
    },
    {
        temp: 38,
        ice: 0.0,
        cold: 0.0,
        heat: 0.34,
        brightness: 1.04,
        contrast: 1.06,
        saturate: 1.18,
        tintRgb: [255, 140, 48],
        tintAlpha: 0.16,
        fogAlpha: 0.0,
        frostGrow: 0.0,
        snowAlpha: 0.0,
        dewAlpha: 0.0,
        hazeAlpha: 0.28,
        emberAlpha: 0.16,
        warpScale: 2.2,
        accent: "#fb923c",
    },
    {
        temp: 60,
        ice: 0.0,
        cold: 0.0,
        heat: 0.88,
        brightness: 1.06,
        contrast: 1.1,
        saturate: 1.24,
        tintRgb: [255, 92, 22],
        tintAlpha: 0.22,
        fogAlpha: 0.0,
        frostGrow: 0.0,
        snowAlpha: 0.0,
        dewAlpha: 0.0,
        hazeAlpha: 0.56,
        emberAlpha: 0.55,
        warpScale: 6.5,
        accent: "#f97316",
    },
    {
        temp: 120,
        ice: 0.0,
        cold: 0.0,
        heat: 1.0,
        brightness: 1.09,
        contrast: 1.14,
        saturate: 1.3,
        tintRgb: [255, 68, 12],
        tintAlpha: 0.28,
        fogAlpha: 0.0,
        frostGrow: 0.0,
        snowAlpha: 0.0,
        dewAlpha: 0.0,
        hazeAlpha: 0.78,
        emberAlpha: 0.92,
        warpScale: 12,
        accent: "#fb923c",
    },
];

function lerp(a, b, t) {
    return a + (b - a) * t;
}

function clamp01(v) {
    return Math.max(0, Math.min(1, v));
}

function getVisualState(celsius) {
    for (const state of VISUAL_STATES) {
        if (celsius < state.max) return state;
    }
    return VISUAL_STATES[VISUAL_STATES.length - 1];
}

function interpolateEnvironment(celsius) {
    let lower = ENV_KEYFRAMES[0];
    let upper = ENV_KEYFRAMES[ENV_KEYFRAMES.length - 1];

    if (celsius <= lower.temp) {
        return { ...lower, state: getVisualState(celsius) };
    }
    if (celsius >= upper.temp) {
        return { ...upper, state: getVisualState(celsius) };
    }

    for (let i = 0; i < ENV_KEYFRAMES.length - 1; i++) {
        if (celsius >= ENV_KEYFRAMES[i].temp && celsius <= ENV_KEYFRAMES[i + 1].temp) {
            lower = ENV_KEYFRAMES[i];
            upper = ENV_KEYFRAMES[i + 1];
            break;
        }
    }

    const t = clamp01((celsius - lower.temp) / (upper.temp - lower.temp));
    const tintRgb = [
        Math.round(lerp(lower.tintRgb[0], upper.tintRgb[0], t)),
        Math.round(lerp(lower.tintRgb[1], upper.tintRgb[1], t)),
        Math.round(lerp(lower.tintRgb[2], upper.tintRgb[2], t)),
    ];

    return {
        state: getVisualState(celsius),
        ice: lerp(lower.ice, upper.ice, t),
        cold: lerp(lower.cold, upper.cold, t),
        heat: lerp(lower.heat, upper.heat, t),
        brightness: lerp(lower.brightness, upper.brightness, t),
        contrast: lerp(lower.contrast, upper.contrast, t),
        saturate: lerp(lower.saturate, upper.saturate, t),
        tintRgb,
        tintAlpha: lerp(lower.tintAlpha, upper.tintAlpha, t),
        fogAlpha: lerp(lower.fogAlpha, upper.fogAlpha, t),
        frostGrow: lerp(lower.frostGrow, upper.frostGrow, t),
        snowAlpha: lerp(lower.snowAlpha, upper.snowAlpha, t),
        dewAlpha: lerp(lower.dewAlpha, upper.dewAlpha, t),
        hazeAlpha: lerp(lower.hazeAlpha, upper.hazeAlpha, t),
        emberAlpha: lerp(lower.emberAlpha, upper.emberAlpha, t),
        warpScale: lerp(lower.warpScale, upper.warpScale, t),
        accent: t < 0.5 ? lower.accent : upper.accent,
    };
}

// Compute normalized marker position along the spectrum bar (-273°C..120°C)
function getSpectrumPercent(celsius) {
    const min = -273.15;
    const max = 120;
    const clamped = Math.max(min, Math.min(max, celsius));
    // Non-linear scale gives comfortable visual room to both sub-zero and warm/hot states
    if (clamped < 0) {
        const ratio = Math.pow((-clamped) / 273.15, 0.45);
        return Math.max(0, 32 - ratio * 32);
    }
    if (clamped <= 60) {
        return 32 + (clamped / 60) * 48;
    }
    return Math.min(100, 80 + ((clamped - 60) / 60) * 20);
}

/**
 * Lightweight ambient overlay controller (edge frost growth, falling snow,
 * sliding water droplets, rising embers, and subtle heat-wave SVG displacement).
 */
export function createEnvironmentEngine(canvas) {
    const root = document.documentElement;
    const ctx = canvas.getContext("2d");
    const heatTurb = document.getElementById("heat-turbulence");
    const heatDisp = document.getElementById("heat-displacement");

    const state = {
        width: window.innerWidth,
        height: window.innerHeight,
        dpr: 1,
        rafId: null,
        lastTime: 0,
        elapsed: 0,
        target: interpolateEnvironment(20),
        current: {
            frostGrow: 0,
            snowAlpha: 0,
            dewAlpha: 0,
            emberAlpha: 0,
            warpScale: 0,
        },
        frostBuckets: [],
        snowflakes: [],
        runners: [],
        embers: [],
    };

    const FROST_BUCKETS = 18;

    function seededRandom(seed) {
        let s = seed % 2147483647;
        return () => {
            s = (s * 16807) % 2147483647;
            return (s - 1) / 2147483646;
        };
    }

    function edgeDist(x, y) {
        const nx = Math.min(x, state.width - x) / (state.width * 0.5);
        const ny = Math.min(y, state.height - y) / (state.height * 0.5);
        return clamp01(Math.min(nx, ny) * 0.72 + Math.hypot(nx, ny) * 0.28);
    }

    function addBranch(buckets, x, y, angle, len, depth, tier, rand) {
        if (depth <= 0 || len < 5) return;
        const ex = x + Math.cos(angle) * len;
        const ey = y + Math.sin(angle) * len;
        const idx = Math.min(FROST_BUCKETS - 1, Math.floor(edgeDist(ex, ey) * FROST_BUCKETS));
        const t = Math.max(0, Math.min(2, tier));
        buckets[idx][t].moveTo(x, y);
        buckets[idx][t].lineTo(ex, ey);

        const feathers = Math.max(2, Math.floor(len / 22));
        for (let i = 1; i <= feathers; i++) {
            const frac = i / (feathers + 0.5);
            const bx = x + (ex - x) * frac;
            const by = y + (ey - y) * frac;
            const fl = len * (0.25 + rand() * 0.16) * (1 - frac * 0.45);
            for (const side of [-1, 1]) {
                if (rand() < 0.8) {
                    const fx = bx + Math.cos(angle + side * (0.72 + rand() * 0.3)) * fl;
                    const fy = by + Math.sin(angle + side * (0.72 + rand() * 0.3)) * fl;
                    const fidx = Math.min(FROST_BUCKETS - 1, Math.floor(edgeDist(fx, fy) * FROST_BUCKETS));
                    buckets[fidx][Math.max(0, t - 1)].moveTo(bx, by);
                    buckets[fidx][Math.max(0, t - 1)].lineTo(fx, fy);
                }
            }
        }
        if (depth > 1) {
            addBranch(buckets, ex, ey, angle + (rand() - 0.5) * 0.45, len * 0.68, depth - 1, t - 1, rand);
            if (rand() < 0.6) {
                const side = rand() < 0.5 ? -1 : 1;
                addBranch(
                    buckets,
                    x + (ex - x) * 0.55,
                    y + (ey - y) * 0.55,
                    angle + side * (0.58 + rand() * 0.4),
                    len * 0.52,
                    depth - 1,
                    t - 1,
                    rand
                );
            }
        }
    }

    function buildAssets() {
        const w = state.width;
        const h = state.height;
        const rand = seededRandom(2027);

        // Progressive corner & edge frost crystal buckets (supplements real ice.jpg photo)
        const buckets = Array.from({ length: FROST_BUCKETS }, () => [new Path2D(), new Path2D(), new Path2D()]);
        const maxLen = Math.hypot(w, h) * 0.15;
        const corners = [
            { x: -3, y: -3, a: Math.atan2(h, w) },
            { x: w + 3, y: -3, a: Math.PI - Math.atan2(h, w) },
            { x: -3, y: h + 3, a: -Math.atan2(h, w) },
            { x: w + 3, y: h + 3, a: -Math.PI + Math.atan2(h, w) },
        ];
        for (const c of corners) {
            for (let k = 0; k < 5; k++) {
                addBranch(buckets, c.x, c.y, c.a + (rand() - 0.5) * 1.25, maxLen * (0.6 + rand() * 0.5), 3, 2, rand);
            }
        }
        state.frostBuckets = buckets;

        // Soft drifting snow motes
        state.snowflakes = Array.from({ length: Math.min(72, Math.floor(w / 20)) }, () => ({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 0.9 + Math.random() * 2.4,
            vy: 24 + Math.random() * 44,
            drift: (Math.random() - 0.5) * 20,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.35 + Math.random() * 0.55,
        }));

        // Occasional sliding condensation droplets along the left/right edges
        state.runners = Array.from({ length: Math.max(4, Math.min(8, Math.floor(w / 210))) }, (_, i) => ({
            x: i % 2 === 0 ? Math.random() * w * 0.24 : w - Math.random() * w * 0.24,
            y: Math.random() * h,
            r: 3.4 + Math.random() * 3.8,
            vy: 14 + Math.random() * 22,
            pause: Math.random() * 3,
            phase: Math.random() * Math.PI * 2,
            trail: [],
        }));

        // Rising glowing embers for Extreme/Apocalyptic Heat
        state.embers = Array.from({ length: Math.min(64, Math.floor(w / 22)) }, () => ({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 1 + Math.random() * 2.5,
            vy: 28 + Math.random() * 72,
            drift: (Math.random() - 0.5) * 26,
            phase: Math.random() * Math.PI * 2,
            alpha: 0.4 + Math.random() * 0.6,
        }));
    }

    function resize() {
        state.width = window.innerWidth;
        state.height = window.innerHeight;
        state.dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.floor(state.width * state.dpr));
        canvas.height = Math.max(1, Math.floor(state.height * state.dpr));
        ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
        buildAssets();
        render(0);
    }

    function drawFrost(amount) {
        const reach = 0.14 + amount * 0.82;
        const exact = reach * FROST_BUCKETS;
        const widths = [0.6, 1.1, 1.8];
        const alphas = [0.24, 0.36, 0.52];

        ctx.save();
        ctx.lineCap = "round";
        ctx.shadowColor = "rgba(210, 244, 255, 0.65)";
        ctx.shadowBlur = 7;

        for (let b = 0; b < FROST_BUCKETS && b <= exact; b++) {
            const fade = Math.min(1, exact - b);
            for (let t = 0; t < 3; t++) {
                const a = alphas[t] * fade * Math.min(1, amount * 1.3);
                if (a < 0.02) continue;
                ctx.lineWidth = widths[t];
                ctx.strokeStyle = `rgba(232, 248, 255, ${a.toFixed(3)})`;
                ctx.stroke(state.frostBuckets[b][t]);
            }
        }
        ctx.restore();
    }

    function drawSnow(dt, alpha) {
        ctx.save();
        for (const s of state.snowflakes) {
            if (!prefersReducedMotion) {
                s.y += s.vy * (0.65 + alpha * 0.7) * dt;
                s.x += (s.drift + Math.sin(state.elapsed * 1.4 + s.phase) * 14) * dt;
                if (s.y > state.height + 10) {
                    s.y = -8;
                    s.x = Math.random() * state.width;
                }
                if (s.x < -10) s.x = state.width + 8;
                if (s.x > state.width + 10) s.x = -8;
            }
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(235, 248, 255, ${(s.alpha * alpha * 0.72).toFixed(3)})`;
            ctx.fill();
        }
        ctx.restore();
    }

    function drawRunners(dt, alpha) {
        ctx.save();
        for (const r of state.runners) {
            if (!prefersReducedMotion) {
                if (r.pause > 0) {
                    r.pause -= dt;
                } else {
                    r.x += Math.sin(state.elapsed * 2 + r.phase) * 10 * dt;
                    r.y += r.vy * dt;
                    r.trail.push({ x: r.x, y: r.y });
                    if (r.trail.length > 34) r.trail.shift();
                    if (r.y > state.height + 20) {
                        r.y = -10;
                        r.trail = [];
                        r.pause = 0.8 + Math.random() * 2.5;
                    }
                }
            }

            if (r.trail.length > 1) {
                for (let i = 1; i < r.trail.length; i++) {
                    const fade = (i / r.trail.length) * alpha * 0.24;
                    ctx.beginPath();
                    ctx.moveTo(r.trail[i - 1].x, r.trail[i - 1].y);
                    ctx.lineTo(r.trail[i].x, r.trail[i].y);
                    ctx.lineWidth = Math.max(0.8, r.r * 0.36 * (i / r.trail.length));
                    ctx.lineCap = "round";
                    ctx.strokeStyle = `rgba(220, 244, 255, ${fade.toFixed(3)})`;
                    ctx.stroke();
                }
            }

            // Tiny lens droplet
            const grad = ctx.createRadialGradient(r.x - r.r * 0.3, r.y - r.r * 0.3, 0.3, r.x, r.y, r.r * 1.25);
            grad.addColorStop(0, `rgba(255, 255, 255, ${(0.88 * alpha).toFixed(2)})`);
            grad.addColorStop(0.55, `rgba(200, 232, 255, ${(0.28 * alpha).toFixed(2)})`);
            grad.addColorStop(1, `rgba(120, 175, 210, ${(0.08 * alpha).toFixed(2)})`);
            ctx.beginPath();
            ctx.ellipse(r.x, r.y, r.r * 0.82, r.r * 1.18, 0, 0, Math.PI * 2);
            ctx.fillStyle = grad;
            ctx.fill();
        }
        ctx.restore();
    }

    function drawEmbers(dt, alpha) {
        ctx.save();
        ctx.shadowColor = "rgba(255, 130, 30, 0.9)";
        ctx.shadowBlur = 9;
        for (const e of state.embers) {
            if (!prefersReducedMotion) {
                e.y -= e.vy * (0.65 + alpha * 0.8) * dt;
                e.x += (e.drift + Math.sin(state.elapsed * 2.2 + e.phase) * 16) * dt;
                if (e.y < -12) {
                    e.y = state.height + 10;
                    e.x = Math.random() * state.width;
                }
                if (e.x < -12) e.x = state.width + 10;
                if (e.x > state.width + 12) e.x = -10;
            }
            const fade = e.alpha * alpha * Math.min(1, e.y / (state.height * 0.28));
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, ${Math.round(165 + Math.sin(state.elapsed * 5 + e.phase) * 45)}, 78, ${fade.toFixed(3)})`;
            ctx.fill();
        }
        ctx.restore();
    }

    function render(dt) {
        ctx.clearRect(0, 0, state.width, state.height);
        const c = state.current;

        if (c.frostGrow > 0.02) drawFrost(c.frostGrow);
        if (c.snowAlpha > 0.02) drawSnow(dt, c.snowAlpha);
        if (c.dewAlpha > 0.02) drawRunners(dt, c.dewAlpha);
        if (c.emberAlpha > 0.02) drawEmbers(dt, c.emberAlpha);

        // Animate subtle SVG heat-wave displacement on the heat photo layer only
        if (heatTurb && heatDisp) {
            if (c.warpScale > 0.15 && !prefersReducedMotion) {
                const fx = 0.008 + Math.sin(state.elapsed * 1.1) * 0.002;
                const fy = 0.032 + Math.cos(state.elapsed * 1.6) * 0.008;
                heatTurb.setAttribute("baseFrequency", `${fx.toFixed(4)} ${fy.toFixed(4)}`);
                heatDisp.setAttribute("scale", c.warpScale.toFixed(2));
            } else {
                heatDisp.setAttribute("scale", c.warpScale > 0.15 ? c.warpScale.toFixed(2) : "0");
            }
        }
    }

    function tick(now) {
        const dt = state.lastTime ? Math.min(0.05, (now - state.lastTime) / 1000) : 0.016;
        state.lastTime = now;
        state.elapsed += dt;

        const ease = Math.min(1, dt * 3.8);
        const t = state.target;
        state.current.frostGrow = lerp(state.current.frostGrow, t.frostGrow, ease);
        state.current.snowAlpha = lerp(state.current.snowAlpha, t.snowAlpha, ease);
        state.current.dewAlpha = lerp(state.current.dewAlpha, t.dewAlpha, ease);
        state.current.emberAlpha = lerp(state.current.emberAlpha, t.emberAlpha, ease);
        state.current.warpScale = lerp(state.current.warpScale, t.warpScale, ease);

        render(dt);

        const active =
            t.frostGrow > 0.01 || t.snowAlpha > 0.01 || t.dewAlpha > 0.01 || t.emberAlpha > 0.01 || t.warpScale > 0.1 ||
            state.current.frostGrow > 0.01 || state.current.snowAlpha > 0.01 ||
            state.current.dewAlpha > 0.01 || state.current.emberAlpha > 0.01 || state.current.warpScale > 0.1;

        if (active && !prefersReducedMotion) {
            state.rafId = requestAnimationFrame(tick);
        } else {
            if (!active) {
                state.current.frostGrow = state.current.snowAlpha = state.current.dewAlpha = state.current.emberAlpha = state.current.warpScale = 0;
                ctx.clearRect(0, 0, state.width, state.height);
                if (heatDisp) heatDisp.setAttribute("scale", "0");
            }
            state.rafId = null;
            state.lastTime = 0;
        }
    }

    function ensureLoop() {
        if (prefersReducedMotion) {
            state.current = {
                frostGrow: state.target.frostGrow,
                snowAlpha: state.target.snowAlpha,
                dewAlpha: state.target.dewAlpha,
                emberAlpha: state.target.emberAlpha,
                warpScale: state.target.warpScale,
            };
            render(0);
            return;
        }
        if (state.rafId === null) {
            state.lastTime = 0;
            state.rafId = requestAnimationFrame(tick);
        }
    }

    function apply(celsius) {
        const env = interpolateEnvironment(celsius);
        state.target = env;

        // Drive layered scene opacity & color atmosphere purely through CSS variables
        root.style.setProperty("--cold-opacity", env.cold.toFixed(3));
        root.style.setProperty("--ice-opacity", env.ice.toFixed(3));
        root.style.setProperty("--heat-opacity", env.heat.toFixed(3));
        root.style.setProperty(
            "--scene-filter",
            `brightness(${env.brightness.toFixed(3)}) contrast(${env.contrast.toFixed(3)}) saturate(${env.saturate.toFixed(3)})`
        );
        root.style.setProperty(
            "--tint-color",
            `rgba(${env.tintRgb[0]}, ${env.tintRgb[1]}, ${env.tintRgb[2]}, ${env.tintAlpha.toFixed(3)})`
        );
        root.style.setProperty("--fog-opacity", env.fogAlpha.toFixed(3));
        root.style.setProperty("--haze-opacity", env.hazeAlpha.toFixed(3));
        root.style.setProperty("--accent-color", env.accent);
        root.style.setProperty("--spectrum-pos", `${getSpectrumPercent(celsius).toFixed(2)}%`);

        document.body.dataset.state = env.state.id;
        ensureLoop();
        return env;
    }

    window.addEventListener("resize", resize);
    resize();

    return { apply };
}
