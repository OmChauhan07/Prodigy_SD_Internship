/**
 * Pure temperature conversion utilities (no DOM or visual logic).
 * Supports Celsius (c), Fahrenheit (f), and Kelvin (k).
 */
const ABSOLUTE_ZERO_C = -273.15;
const ABSOLUTE_ZERO_EPS = 1e-9;

export function toCelsius(value, unit) {
    if (unit === "c") return value;
    if (unit === "f") return ((value - 32) * 5) / 9;
    if (unit === "k") return value - 273.15;
    throw new Error(`Unsupported unit: ${unit}`);
}

export function fromCelsius(celsius, unit) {
    if (unit === "c") return celsius;
    if (unit === "f") return (celsius * 9) / 5 + 32;
    if (unit === "k") return celsius + 273.15;
    throw new Error(`Unsupported unit: ${unit}`);
}

export function isBelowAbsoluteZero(celsius) {
    return celsius < ABSOLUTE_ZERO_C - ABSOLUTE_ZERO_EPS;
}

export function formatTemperature(value) {
    const rounded = Math.round(value * 100) / 100;
    const normalized = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
    return normalized.toFixed(2).replace(/\.?0+$/, "");
}
