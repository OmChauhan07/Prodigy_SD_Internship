export async function convertTemperature(value, unit, signal) {
  let response;
  try {
    response = await fetch("/api/convert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value, unit }),
      signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new Error("Cannot reach the FastAPI backend. Ensure Task-1 backend is running on port 8000.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail =
      typeof data.detail === "string"
        ? data.detail
        : "Unable to convert temperature.";
    const error = new Error(detail);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function fetchStates(signal) {
  const response = await fetch("/api/states", { signal });
  if (!response.ok) {
    throw new Error("Could not load temperature states.");
  }
  return response.json();
}
