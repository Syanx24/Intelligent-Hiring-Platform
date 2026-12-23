const production = process.env.NODE_ENV === "production";
const localOrigins = ["localhost", "127.0.0.1"].flatMap((host) =>
  [5173, 3000].map((port) => `http://${host}:${port}`),
);

export const clientOrigins = new Set([
  ...(process.env.CLIENT_URL || "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean),
  ...(production ? [] : localOrigins),
]);

export function validateRuntime() {
  if (process.env.TRUST_PROXY_HOPS && !/^\d{1,2}$/.test(process.env.TRUST_PROXY_HOPS)) {
    throw new Error("TRUST_PROXY_HOPS must be a non-negative integer.");
  }
  if (!process.env.MONGODB_URI?.trim()) throw new Error("MONGODB_URI is required.");
  if (!process.env.JWT_SECRET?.trim()) throw new Error("JWT_SECRET is required.");
  if (production && Buffer.byteLength(process.env.JWT_SECRET.trim()) < 32) {
    throw new Error("Set JWT_SECRET to at least 32 random bytes in production.");
  }
  if (!clientOrigins.size) throw new Error("CLIENT_URL is required in production.");
  for (const origin of clientOrigins) {
    if (!URL.canParse(origin) || new URL(origin).origin !== origin ||
        !(production ? /^https:\/\// : /^https?:\/\//).test(origin)) {
      throw new Error("CLIENT_URL must contain exact frontend origins. Use HTTPS in production.");
    }
  }
  if (!!process.env.GITHUB_CLIENT_ID !== !!process.env.GITHUB_CLIENT_SECRET) {
    throw new Error("Set both GitHub OAuth credentials or neither.");
  }
  if (production && process.env.GITHUB_CLIENT_ID &&
      !/^https:\/\/[^/]+\/api\/auth\/github\/callback$/.test(process.env.GITHUB_CALLBACK_URL || "")) {
    throw new Error("Configure a fixed HTTPS GITHUB_CALLBACK_URL for production.");
  }
}
