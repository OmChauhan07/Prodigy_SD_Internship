const API_BASE = "/api";

export class ApiError extends Error {
  constructor(message, status, fieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function parseFastApiErrors(data, fallbackMessage) {
  if (!data) {
    return { message: fallbackMessage, fieldErrors: {} };
  }

  if (typeof data.detail === "string") {
    const fieldErrors = {};
    if (data.detail.toLowerCase().includes("email")) {
      fieldErrors.email = data.detail;
    }
    return { message: data.detail, fieldErrors };
  }

  if (Array.isArray(data.detail)) {
    const fieldErrors = {};
    const messages = [];
    for (const item of data.detail) {
      const loc = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : null;
      const cleanMsg = (item.msg || "Invalid value").replace(/^Value error,\s*/i, "");
      if (loc && ["name", "phone", "email"].includes(loc)) {
        fieldErrors[loc] = cleanMsg;
      }
      messages.push(cleanMsg);
    }
    return {
      message: messages[0] || fallbackMessage,
      fieldErrors,
    };
  }

  return { message: fallbackMessage, fieldErrors: {} };
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new ApiError(
      "Unable to reach the backend server. Make sure the Python API is running on port 8002.",
      0
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const { message, fieldErrors } = parseFastApiErrors(
      data,
      `Request failed (${response.status})`
    );
    throw new ApiError(message, response.status, fieldErrors);
  }

  return data;
}

export async function fetchContacts({ search = "", sort = "name_asc", signal } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (sort) params.set("sort", sort);
  const query = params.toString();
  return request(`/contacts${query ? `?${query}` : ""}`, { signal });
}

export async function createContact(payload) {
  return request("/contacts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateContact(id, payload) {
  return request(`/contacts/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteContact(id) {
  return request(`/contacts/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
