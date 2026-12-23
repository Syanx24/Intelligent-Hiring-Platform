import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import apiRouter from "./routes/index.js";
import { clientOrigins, ConfigurationError, validateRuntime } from "./config/runtime.js";
import Application from "./models/Application.js";
import Candidate from "./models/Candidate.js";
import Recruiter from "./models/Recruiter.js";

const app = express();
export default app;

// Share one startup attempt across concurrent requests on a cold instance.
let startup;
async function connect() {
  validateRuntime();
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([Application.init(), Candidate.init(), Recruiter.init()]);
}

export function initializeApi() {
  if (!startup) {
    startup = connect().catch((error) => {
      startup = undefined;
      throw error;
    });
  }
  return startup;
}

app.disable("x-powered-by");
if (process.env.TRUST_PROXY_HOPS) {
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
}
app.use((_req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "no-referrer");
  res.set("Cache-Control", "no-store");
  next();
});
app.use(cors({
  origin(origin, done) {
    if (!origin || clientOrigins.has(origin)) return done(null, true);
    done(Object.assign(new Error("Origin denied"), { status: 403 }));
  },
}));
app.use("/api", async (_req, res, next) => {
  try {
    await initializeApi();
  } catch (error) {
    console.error("API initialization failed:", error instanceof ConfigurationError ? error.message : error.name);
    return res.status(503).json({ ready: false });
  }
  next();
});
app.get("/api/ready", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});

// Limit expensive operations before parsing uploads. Multi-instance deployments
// should also enforce shared limits at the reverse proxy.
function rateLimit(max, windowMs = 60000) {
  const clients = new Map();
  const cleanup = setInterval(() => {
    for (const [ip, entry] of clients) if (entry.until <= Date.now()) clients.delete(ip);
  }, windowMs);
  cleanup.unref();
  return (req, res, next) => {
    const now = Date.now();
    let entry = clients.get(req.ip);
    if (!entry || entry.until <= now) {
      entry = { count: 0, until: now + windowMs };
      clients.set(req.ip, entry);
    }
    if (++entry.count <= max) return next();
    res.set("Retry-After", String(Math.ceil((entry.until - now) / 1000)));
    return res.status(429).json({ message: "Too many requests. Please try again later." });
  };
}
app.use("/api", rateLimit(300));
app.post(["/api/auth/login", "/api/auth/register", "/api/about/images/admin/verify"], rateLimit(20));
app.post("/api/improvement-plans", rateLimit(10));
app.post(["/api/applications", "/api/about/images", "/api/auth/upload-avatar",
  "/api/auth/upload-resume"], rateLimit(20), express.json({ limit: "5mb" }));
app.get("/api/github-summary", rateLimit(20));
app.use("/api", express.json({ limit: "100kb" }), apiRouter);
app.use((_req, res) => res.status(404).json({ message: "Route not found." }));
app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 413) return res.status(413).json({ message: "Request too large." });
  if (error.status === 403) return res.status(403).json({ message: "Origin not allowed." });
  if (error.status === 400 || ["ValidationError", "CastError"].includes(error.name)) {
    return res.status(400).json({ message: "Please check the submitted fields." });
  }
  if (error.code === 11000) return res.status(409).json({ message: "Record already exists." });
  console.error("API request failed", error.name, error.code);
  res.status(500).json({ message: "An unexpected server error occurred." });
});
