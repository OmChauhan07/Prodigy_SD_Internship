async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch {
    throw new Error("Cannot reach the FastAPI backend on port 8003.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.detail;
    const msg =
      typeof detail === "string"
        ? detail
        : detail?.message || "Request failed.";
    const error = new Error(msg);
    error.conflicts = Array.isArray(detail?.conflicts) ? detail.conflicts : [];
    error.status = response.status;
    throw error;
  }
  return data;
}

export function fetchLevels() {
  return request("/api/levels");
}

export function generateSudoku(difficulty) {
  return request("/api/generate", {
    method: "POST",
    body: JSON.stringify({ difficulty }),
  });
}

export function validateSudoku(grid) {
  return request("/api/validate", {
    method: "POST",
    body: JSON.stringify({ grid }),
  });
}

export function solveSudokuApi(grid) {
  return request("/api/solve", {
    method: "POST",
    body: JSON.stringify({ grid }),
  });
}

export function fetchHint(grid) {
  return request("/api/hint", {
    method: "POST",
    body: JSON.stringify({ grid }),
  });
}
