import {
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  requestJson,
  setStoredAuth,
} from "./apiClient.js";

export async function registerUser(credentials) {
  const data = await requestJson(
    "/api/auth/register",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    },
    "Registration failed",
  );
  if (data.token) setStoredAuth(data.token, data.user);
  return data;
}

export async function loginUser(credentials) {
  const data = await requestJson(
    "/api/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    },
    "Login failed",
  );
  if (data.token) setStoredAuth(data.token, data.user);
  return data;
}

export async function getCurrentUser({ signal } = {}) {
  const token = getStoredToken();
  if (!token) return null;

  try {
    const user = await requestJson("/api/auth/me", { signal }, "Session verification failed");
    if (getStoredToken() !== token) return null;
    setStoredAuth(token, user);
    return user;
  } catch (error) {
    if (getStoredToken() !== token || error.name === "AbortError") return null;
    if (error.status === 401 || error.status === 403) {
      clearStoredAuth();
      return null;
    }
    return getStoredUser();
  }
}

export async function updateUserProfile(profileData) {
  const data = await requestJson(
    "/api/auth/profile",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profileData),
    },
    "Could not update profile",
  );
  if (data.user) {
    setStoredAuth(getStoredToken(), data.user);
  }
  return data.user;
}

export async function uploadProfileAvatar({ fileName, fileData }) {
  const data = await requestJson(
    "/api/auth/upload-avatar",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName, fileData }),
    },
    "Could not upload profile photo",
  );
  if (data.user) setStoredAuth(getStoredToken(), data.user);
  return data;
}

export async function removeProfileAvatar() {
  const data = await requestJson(
    "/api/auth/avatar",
    { method: "DELETE" },
    "Could not remove profile photo",
  );
  if (data.user) setStoredAuth(getStoredToken(), data.user);
  return data;
}

