import { toCelsius, fromCelsius, formatTemperature, isBelowAbsoluteZero } from "./conversion.js";
import { createEnvironmentEngine } from "./environment.js";

const form = document.getElementById("converter-form");
const clearBtn = document.getElementById("clear-btn");
const errorBox = document.getElementById("error-box");
const envLabel = document.getElementById("env-label");
const envRange = document.getElementById("env-range");
const envDesc = document.getElementById("env-desc");
const presetButtons = Array.from(document.querySelectorAll(".preset-btn"));

const inputs = {
    c: document.getElementById("temp-c"),
    f: document.getElementById("temp-f"),
    k: document.getElementById("temp-k"),
};

const environment = createEnvironmentEngine(document.getElementById("env-canvas"));

function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.remove("hidden");
}

function hideError() {
    errorBox.classList.add("hidden");
}

function clearOtherInputs(sourceUnit) {
    for (const [unit, input] of Object.entries(inputs)) {
        if (unit !== sourceUnit) {
            input.value = "";
        }
    }
}

function setAllFromCelsius(celsius) {
    inputs.c.value = formatTemperature(celsius);
    inputs.f.value = formatTemperature(fromCelsius(celsius, "f"));
    inputs.k.value = formatTemperature(fromCelsius(celsius, "k"));
    hideError();
    updateEnvironmentStatus(celsius);
    updatePresetHighlight(celsius);
}

function updatePresetHighlight(activeCelsius) {
    for (const btn of presetButtons) {
        const presetC = Number(btn.dataset.tempC);
        const isMatch = activeCelsius !== null && Math.abs(activeCelsius - presetC) < 0.05;
        btn.classList.toggle("active", isMatch);
    }
}

function updateEnvironmentStatus(celsius) {
    const env = environment.apply(celsius);
    envLabel.textContent = env.state.label;
    envRange.textContent = env.state.range;
    envDesc.textContent = env.state.description;
}

function handleInput(event) {
    const sourceInput = event.target;
    const sourceUnit = sourceInput.dataset.unit;
    const raw = sourceInput.value.trim();

    // Empty or partial numeric input (e.g., just "-" or ".")
    if (raw === "" || raw === "-" || raw === "." || raw === "-.") {
        hideError();
        clearOtherInputs(sourceUnit);
        updatePresetHighlight(null);
        return;
    }

    const numericValue = Number(raw);
    if (!Number.isFinite(numericValue)) {
        clearOtherInputs(sourceUnit);
        showError("Please enter a valid numeric temperature.");
        updatePresetHighlight(null);
        return;
    }

    const celsius = toCelsius(numericValue, sourceUnit);
    if (isBelowAbsoluteZero(celsius)) {
        clearOtherInputs(sourceUnit);
        showError("Temperature cannot be below absolute zero (−273.15°C / −459.67°F / 0 K).");
        updateEnvironmentStatus(-273.15);
        updatePresetHighlight(null);
        return;
    }

    hideError();
    for (const [unit, input] of Object.entries(inputs)) {
        if (unit !== sourceUnit) {
            input.value = formatTemperature(fromCelsius(celsius, unit));
        }
    }

    updateEnvironmentStatus(celsius);
    updatePresetHighlight(celsius);
}

function handleClear() {
    for (const input of Object.values(inputs)) {
        input.value = "";
    }
    hideError();
    updatePresetHighlight(null);
    inputs.c.focus();
}

function handlePresetClick(event) {
    setAllFromCelsius(Number(event.currentTarget.dataset.tempC));
}

form.addEventListener("submit", (event) => event.preventDefault());
clearBtn.addEventListener("click", handleClear);
presetButtons.forEach((btn) => btn.addEventListener("click", handlePresetClick));

for (const input of Object.values(inputs)) {
    input.addEventListener("input", handleInput);
}

// Start at a comfortable 20°C
setAllFromCelsius(20);
