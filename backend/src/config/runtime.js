const production = process.env.NODE_ENV === "production";
const localOrigins = ["localhost", "127.0.0.1"].flatMap((host) =>
  [5173, 3000].map((port) => `http://${host}:${port}`),
);

// Only static, non-sensitive validation messages belong in deployment logs.
export class ConfigurationError extends Error {}

const configuredOrigins = (process.env.CLIENT_URL || "")
  .split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
const allowedScheme = production ? /^https:\/\// : /^https?:\/\//;
const validOrigins = configuredOrigins.filter((origin) =>
  allowedScheme.test(origin) && URL.canParse(origin) && new URL(origin).origin === origin,
);
if (configuredOrigins.length !== validOrigins.length) {
  console.warn("Ignoring invalid CLIENT_URL entries. Production requires exact HTTPS origins.");
}
export const clientOrigins = new Set([...validOrigins, ...(production ? [] : localOrigins)]);

export function validateRuntime() {
  if (process.env.TRUST_PROXY_HOPS && !/^\d{1,2}$/.test(process.env.TRUST_PROXY_HOPS)) {
    throw new ConfigurationError("TRUST_PROXY_HOPS must be a non-negative integer.");
  }
  if (!process.env.MONGODB_URI?.trim()) throw new ConfigurationError("MONGODB_URI is required.");
  if (!process.env.JWT_SECRET?.trim()) throw new ConfigurationError("JWT_SECRET is required.");
  if (production && Buffer.byteLength(process.env.JWT_SECRET.trim()) < 32) {
    throw new ConfigurationError("Set JWT_SECRET to at least 32 random bytes in production.");
  }
  if (!clientOrigins.size) throw new ConfigurationError("CLIENT_URL needs at least one exact HTTPS origin.");
  if (!!process.env.GITHUB_CLIENT_ID !== !!process.env.GITHUB_CLIENT_SECRET) {
    throw new ConfigurationError("Set both GitHub OAuth credentials or neither.");
  }
  if (production && process.env.GITHUB_CLIENT_ID &&
      !/^https:\/\/[^/]+\/api\/auth\/github\/callback$/.test(process.env.GITHUB_CALLBACK_URL?.trim() || "")) {
    throw new ConfigurationError("Configure a fixed HTTPS GITHUB_CALLBACK_URL for production.");
  }
}
