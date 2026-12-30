import { useCallback, useEffect, useRef, useState } from "react";
import { convertTemperature, fetchStates } from "./api/convert";
import { createEnvironmentEngine } from "./utils/environment";
import { formatTemperature } from "./utils/format";

const DEFAULT_PRESETS = [-100, -15, 5, 20, 32, 48, 120];
const DEFAULT_STATE = {
  id: "comfortable",
  label: "Comfortable",
  range: "12°C to 25°C",
  description:
    "Clear glass looks into a warm, balanced living room bathed in calm interior light.",
};

function formatPresetLabel(tempC) {
  return tempC < 0 ? `−${Math.abs(tempC)}°C` : `${tempC}°C`;
}

export default function App() {
  const [values, setValues] = useState({ c: "20", f: "68", k: "293.15" });
  const [activeCelsius, setActiveCelsius] = useState(20);
  const [presets, setPresets] = useState(DEFAULT_PRESETS);
  const [envState, setEnvState] = useState(DEFAULT_STATE);
  const [error, setError] = useState("");

  const canvasRef = useRef(null);
  const heatTurbRef = useRef(null);
  const heatDispRef = useRef(null);
  const engineRef = useRef(null);
  const celsiusInputRef = useRef(null);
  const abortRef = useRef(null);

  const applyEnvironment = useCallback((celsius) => {
    setActiveCelsius(celsius);
    if (engineRef.current) {
      const env = engineRef.current.apply(celsius);
      setEnvState(env.state);
    }
  }, []);

  const runConversion = useCallback(
    async (numericValue, unit, keepSourceRaw = null) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const data = await convertTemperature(numericValue, unit, controller.signal);
        setError("");
        setValues({
          c: unit === "c" && keepSourceRaw !== null ? keepSourceRaw : formatTemperature(data.celsius),
          f: unit === "f" && keepSourceRaw !== null ? keepSourceRaw : formatTemperature(data.fahrenheit),
          k: unit === "k" && keepSourceRaw !== null ? keepSourceRaw : formatTemperature(data.kelvin),
        });
        setActiveCelsius(data.celsius);
        if (engineRef.current) {
          engineRef.current.apply(data.celsius);
        }
        setEnvState(data.state);
      } catch (err) {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Conversion failed.");
        setValues({
          c: unit === "c" && keepSourceRaw !== null ? keepSourceRaw : "",
          f: unit === "f" && keepSourceRaw !== null ? keepSourceRaw : "",
          k: unit === "k" && keepSourceRaw !== null ? keepSourceRaw : "",
        });
        setActiveCelsius(null);
        if (err?.status === 422) {
          if (engineRef.current) {
            const env = engineRef.current.apply(-273.15);
            setEnvState(env.state);
          }
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!canvasRef.current) return undefined;
    const engine = createEnvironmentEngine(
      canvasRef.current,
      heatTurbRef.current,
      heatDispRef.current
    );
    engineRef.current = engine;
    const env = engine.apply(20);
    setEnvState(env.state);

    const controller = new AbortController();
    fetchStates(controller.signal)
      .then((data) => {
        if (Array.isArray(data?.presets_c) && data.presets_c.length > 0) {
          setPresets(data.presets_c);
        }
      })
      .catch(() => {
        // Default presets remain usable while backend reconnects.
      });

    runConversion(20, "c", "20");

    return () => {
      controller.abort();
      if (abortRef.current) abortRef.current.abort();
      engine.destroy();
      engineRef.current = null;
    };
  }, [runConversion]);

  const handleInputChange = (unit, raw) => {
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed === "-" || trimmed === "." || trimmed === "-.") {
      if (abortRef.current) abortRef.current.abort();
      setError("");
      setActiveCelsius(null);
      setValues({
        c: unit === "c" ? raw : "",
        f: unit === "f" ? raw : "",
        k: unit === "k" ? raw : "",
      });
      return;
    }

    const numericValue = Number(trimmed);
    setValues((prev) => ({ ...prev, [unit]: raw }));

    if (!Number.isFinite(numericValue)) {
      setError("Please enter a valid numeric temperature.");
      setActiveCelsius(null);
      setValues({
        c: unit === "c" ? raw : "",
        f: unit === "f" ? raw : "",
        k: unit === "k" ? raw : "",
      });
      return;
    }

    runConversion(numericValue, unit, raw);
  };

  const handleClear = () => {
    if (abortRef.current) abortRef.current.abort();
    setValues({ c: "", f: "", k: "" });
    setError("");
    setActiveCelsius(null);
    celsiusInputRef.current?.focus();
  };

  const handlePresetClick = (tempC) => {
    applyEnvironment(tempC);
    runConversion(tempC, "c");
  };

  return (
    <>
      <div className="scene" aria-hidden="true">
        <img src="/scene/clear.jpg" alt="" className="scene-layer layer-clear" />
        <img src="/scene/cold.jpg" alt="" className="scene-layer layer-cold" />
        <img src="/scene/ice.jpg" alt="" className="scene-layer layer-ice" />
        <img src="/scene/heat.jpg" alt="" className="scene-layer layer-heat" />

        <div className="scene-tint" />
        <div className="scene-fog" />
        <div className="scene-haze" />
        <canvas ref={canvasRef} className="env-canvas" />
        <div className="scene-vignette" />
      </div>

      <svg className="svg-defs" aria-hidden="true" focusable="false">
        <defs>
          <filter id="heat-warp" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence
              ref={heatTurbRef}
              type="fractalNoise"
              baseFrequency="0.008 0.032"
              numOctaves="2"
              seed="3"
              result="turb"
            />
            <feDisplacementMap
              ref={heatDispRef}
              in="SourceGraphic"
              in2="turb"
              scale="0"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <div className="app-shell">
        <header className="top-bar">
          <div className="brand">
            <span className="brand-dot" aria-hidden="true" />
            <span>Temperature Converter</span>
          </div>

          <nav className="preset-nav" aria-label="Temperature presets">
            {presets.map((tempC) => {
              const isMatch =
                activeCelsius !== null && Math.abs(activeCelsius - tempC) < 0.05;
              return (
                <button
                  key={tempC}
                  type="button"
                  className={`preset-btn ${isMatch ? "active" : ""}`}
                  onClick={() => handlePresetClick(tempC)}
                >
                  {formatPresetLabel(tempC)}
                </button>
              );
            })}
          </nav>
        </header>

        <main className="converter-panel" aria-label="Temperature conversion panel">
          <div className="panel-header">
            <p className="panel-hint">
              Edit any unit to convert the others in real time
            </p>
            <button
              type="button"
              className="clear-btn"
              title="Clear all fields"
              aria-label="Clear all fields"
              onClick={handleClear}
            >
              Clear
            </button>
          </div>

          <form
            className="unit-grid"
            onSubmit={(event) => event.preventDefault()}
          >
            <div className="unit-box">
              <label htmlFor="temp-c">Celsius</label>
              <div className="input-wrapper">
                <input
                  ref={celsiusInputRef}
                  type="number"
                  id="temp-c"
                  step="any"
                  inputMode="decimal"
                  placeholder="0"
                  autoComplete="off"
                  value={values.c}
                  onChange={(event) => handleInputChange("c", event.target.value)}
                />
                <span className="unit-symbol">°C</span>
              </div>
            </div>

            <div className="unit-box">
              <label htmlFor="temp-f">Fahrenheit</label>
              <div className="input-wrapper">
                <input
                  type="number"
                  id="temp-f"
                  step="any"
                  inputMode="decimal"
                  placeholder="32"
                  autoComplete="off"
                  value={values.f}
                  onChange={(event) => handleInputChange("f", event.target.value)}
                />
                <span className="unit-symbol">°F</span>
              </div>
            </div>

            <div className="unit-box">
              <label htmlFor="temp-k">Kelvin</label>
              <div className="input-wrapper">
                <input
                  type="number"
                  id="temp-k"
                  step="any"
                  inputMode="decimal"
                  placeholder="273.15"
                  autoComplete="off"
                  value={values.k}
                  onChange={(event) => handleInputChange("k", event.target.value)}
                />
                <span className="unit-symbol">K</span>
              </div>
            </div>
          </form>

          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
        </main>

        <footer className="env-status">
          <div className="status-text">
            <div className="status-header">
              <span className="status-badge">{envState.label}</span>
              <span className="status-range">{envState.range}</span>
            </div>
            <p className="status-desc">{envState.description}</p>
          </div>

          <div className="spectrum-wrap" aria-hidden="true">
            <div className="spectrum-track">
              <span className="spectrum-marker" />
            </div>
            <div className="spectrum-ticks">
              <span>−273°C</span>
              <span>0°C</span>
              <span>20°C</span>
              <span>60°C</span>
              <span>120°C+</span>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
