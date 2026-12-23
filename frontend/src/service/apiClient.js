const getApiBaseUrl = () => {
  const envUrl = (import.meta.env.VITE_BACKEND_URL || "").trim().replace(/\/$/, "");
  if (typeof window !== "undefined") {
    const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (!isLocal && (envUrl.includes("localhost") || envUrl.includes("127.0.0.1"))) {
      return "";
    }
  }
  return envUrl;
};

const API_BASE_URL = getApiBaseUrl();

// Only send the bearer token to our own resume routes. External links stay ordinary links.
export function openResume(event) {
  const path = event.currentTarget.getAttribute("href");
  if (!/^\/api\/resumes\/(?:(?:user|application)\/)?[a-f0-9]{24}$/i.test(path)) return;
  event.preventDefault();
  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  fetch(API_BASE_URL + path, {
    headers: { Authorization: "Bearer " + getStoredToken() },
    redirect: "error",
  }).then(async (response) => {
    if (!response.ok || !response.headers.get("content-type")?.startsWith("application/pdf")) {
      throw new Error("The resume is unavailable. Check your session and try again.");
    }
    const url = URL.createObjectURL(await response.blob());
    (tab || window).location.replace(url);
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  }).catch((error) => {
    tab?.close();
    window.alert(error.message);
  });
}

export function safeLink(value) {
  return typeof value === "string" && (/^https?:\/\//i.test(value) ||
    /^\/api\/resumes\/(?:(?:user|application)\/)?[a-f0-9]{24}$/i.test(value)) ? value : undefined;
}

export function getStoredToken() {
  try {
    return localStorage.getItem("token") || "";
  } catch {
    return "";
  }
}

export function setStoredAuth(token, user) {
  try {
    if (token) localStorage.setItem("token", token);
    else localStorage.removeItem("token");
    if (user) localStorage.setItem("user", JSON.stringify(user));
    else localStorage.removeItem("user");
  } catch {
    // Ignore unavailable browser storage.
  }
}

export function clearStoredAuth() {
  try {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
  } catch {
    // Ignore unavailable browser storage.
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function requestJson(url, options = {}, fallbackMessage = "Request failed") {
  const headers = { ...options.headers };
  const token = getStoredToken();

  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers,
  });
  const body = response.headers.get("content-type")?.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const error = new Error(body?.message || `${fallbackMessage} (${response.status}).`);
    error.status = response.status;
    if (Array.isArray(body?.errors)) error.errors = body.errors;
    throw error;
  }
  if (!body) throw new Error("The server returned an invalid response.");
  return body;
}
