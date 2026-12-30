async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch {
    throw new Error("Cannot reach the FastAPI backend on port 8004.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.detail || "Request failed.";
    throw new Error(typeof detail === "string" ? detail : "Request failed.");
  }
  return data;
}

export function fetchCategories() {
  return request("/api/categories");
}

export function fetchRuns() {
  return request("/api/runs");
}

export function fetchProducts({ search = "", minRating = 0, sort = "newest", runId = "" } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (Number(minRating) > 0) params.set("min_rating", String(minRating));
  if (sort) params.set("sort", sort);
  if (runId) params.set("run_id", String(runId));
  return request(`/api/products?${params.toString()}`);
}

export function startScrape({ category, pages }) {
  return request("/api/scrape", {
    method: "POST",
    body: JSON.stringify({ category, pages: Number(pages) }),
  });
}

export function clearProducts() {
  return request("/api/products", { method: "DELETE" });
}

export function buildCsvDownloadUrl({ search = "", minRating = 0, sort = "newest", runId = "" } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (Number(minRating) > 0) params.set("min_rating", String(minRating));
  if (sort) params.set("sort", sort);
  if (runId) params.set("run_id", String(runId));
  return `/api/export/csv?${params.toString()}`;
}
