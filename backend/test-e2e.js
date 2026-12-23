import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createHash, randomBytes } from "node:crypto";
import { Writable } from "node:stream";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server-core";

// Never load developer credentials or write to a configured database.
Object.assign(process.env, {
  NODE_ENV: "production",
  CLIENT_URL: "http://localhost:5173,https://hiring.example/,https://invalid.example/path",
  GITHUB_CLIENT_ID: "test",
  GITHUB_CLIENT_SECRET: "test",
  GITHUB_CALLBACK_URL: "https://api.example/api/auth/github/callback ",
  CLOUDINARY_CLOUD_NAME: "test",
  CLOUDINARY_API_KEY: "test",
  CLOUDINARY_API_SECRET: "test",
  JWT_SECRET: randomBytes(32).toString("hex"),
  ABOUT_US_ADMIN_PASSWORD: "test-password",
});
const { default: app } = await import("./src/server.js");
const { default: cloudinary } = await import("./src/config/cloudinary.js");
const assets = new Map();
let db, server, base;
const realFetch = globalThis.fetch;

before(async () => {
  db = await MongoMemoryServer.create({ instance: { launchTimeout: 120000 }, binary: { downloadDir: "./node_modules/.cache/mongodb" } });
  process.env.MONGODB_URI = db.getUri();
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api";
  cloudinary.uploader.upload_stream = (options, callback) => new Writable({
    write(chunk, encoding, done) {
      if (options.resource_type === "raw") assert.equal(options.type, "authenticated");
      const id = options.folder + "/" + options.public_id;
      assets.set(id, chunk);
      callback(null, { public_id: id, secure_url: "https://res.cloudinary.com/test/image/upload/" + id + ".png" });
      done();
    },
  });
  cloudinary.uploader.destroy = async (id) => {
    assets.delete(id);
    return { result: "ok" };
  };
  globalThis.fetch = async (url, options) => {
    if (url.startsWith(base)) return realFetch(url, options);
    if (url.startsWith("https://res.cloudinary.com/test/raw/authenticated/s--")) {
      const path = new URL(url).pathname;
      const id = path.slice(path.indexOf("intelligent-hiring/"));
      if (assets.has(id)) return new Response(assets.get(id));
    }
    if (url === "https://github.com/login/oauth/access_token") return Response.json({ access_token: "fake" });
    if (url === "https://api.github.com/user") return Response.json({ id: 100, login: "alice" });
    if (url === "https://api.github.com/user/emails") return Response.json([
      { email: "alice@example.org", primary: true, verified: true },
    ]);
    throw new Error("Unexpected external request");
  };
});

after(async () => {
  globalThis.fetch = realFetch;
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (db) await db.stop();
});

async function api(method, path, expected, token, body, headers = {}) {
  const response = await fetch(base + path.replace(/^\/api\//, '/'), {
    method, redirect: "manual",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const type = response.headers.get("content-type") || "";
  const data = type.includes("application/json") ? await response.json() : await response.text();
  assert.equal(response.status, expected, method + " " + path + " got " + response.status + " " + (data?.message || ""));
  return data;
}

const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const pdf = "%PDF-1.4\nTest content\n%%EOF";
const asPDF = (str) => "data:application/pdf;base64," + Buffer.from(str).toString("base64");
const credentials = (role, id) => ({ role, name: "Alex Developer", email: id + "@example.org", password: "Example-123!" });
const register = (role, id) => api("POST", "/auth/register", 201, null, credentials(role, id));

test("readiness, input limits, CORS and OAuth callback validation", async () => {
  const readiness = await Promise.all([api("GET", "/ready", 200), api("GET", "/ready", 200)]);
  assert.deepEqual(readiness, [{ ready: true }, { ready: true }]);
  for (const path of ["/jobs", "/improvement-plans"]) {
    const result = await api("GET", path, 200, null, undefined, { Origin: "https://hiring.example" });
    assert.ok(Array.isArray(result));
  }
  for (const origin of ["http://localhost:5173", "https://invalid.example"]) {
    await api("GET", "/jobs", 403, null, undefined, { Origin: origin });
  }
  await api("GET", "/health", 403, null, undefined, { Origin: "https://other.vercel.app" });
  await api("GET", "/health", 200, null, undefined, { Origin: "https://hiring.example" });
  await api("GET", "/jobs?search[]=x", 400);
  await api("POST", "/auth/login", 413, null, { data: "a".repeat(110000) });
  await api("GET", "/auth/github/callback?code=test&state=bad", 400);
  const verifier = randomBytes(32).toString("hex");
  const challenge = createHash("sha256").update(verifier).digest("hex");
  const response = await fetch(base + "/auth/github?return_to=https://other.vercel.app&challenge=" + challenge, { redirect: "manual" });
  assert.equal(response.status, 302);
  const state = new URL(response.headers.get("location")).searchParams.get("state");
  assert.equal(JSON.parse(Buffer.from(state, "base64url")).clientUrl, "https://hiring.example");
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  const cancelled = await fetch(base + "/auth/github/callback?error=cancelled&state=" + state, {
    redirect: "manual", headers: { Cookie: cookie.split(";")[0] },
  });
  assert.equal(new URL(cancelled.headers.get("location")).origin, "https://hiring.example");
  const start = await fetch(base + "/auth/github?challenge=" + challenge, { redirect: "manual" });
  const nextState = new URL(start.headers.get("location")).searchParams.get("state");
  const callback = await fetch(base + "/auth/github/callback?code=test&state=" + nextState, {
    redirect: "manual", headers: { Cookie: start.headers.get("set-cookie").split(";")[0] },
  });
  const code = new URLSearchParams(new URL(callback.headers.get("location")).hash.slice(1)).get("oauth_code");
  assert.ok(code);
  const exchange = "/auth/github/exchange";
  await api("POST", exchange, 401, null, { code, verifier: "a".repeat(64) });
  const session = await api("POST", exchange, 200, null, { code, verifier });
  assert.equal(session.user.email, "alice@example.org");
  await api("POST", exchange, 401, null, { code, verifier });
});

test("registration, login and profile updates", async () => {
  const user = await register("candidate", "login");
  assert.equal(user.user.password, undefined);
  const plan = await api("POST", "/improvement-plans", 201, null, { title: "Add filters" });
  const path = "/improvement-plans/" + plan._id;
  await api("PATCH", path, 401, null, { completed: true });
  await api("PATCH", path, 403, user.token, { completed: true });
  process.env.ROADMAP_ADMIN_IDS = user.user._id;
  assert.equal((await api("PATCH", path, 200, user.token, { completed: true })).status, "Completed");
  await api("POST", "/auth/register", 409, null, credentials("company", "login"));
  await api("POST", "/auth/login", 401, null, credentials("company", "login"));
  const login = await api("POST", "/auth/login", 200, null, credentials("candidate", "login"));
  await api("GET", "/auth/me", 401, "invalid");
  const profile = await api("PUT", "/auth/profile", 200, login.token, { skills: ["React"], role: "company" });
  assert.equal(profile.user.role, "candidate");
  assert.deepEqual(profile.user.skills, ["React"]);
  await api("PUT", "/auth/profile", 400, login.token, { portfolioUrl: "javascript:bad" });
  await api("POST", "/auth/upload-avatar", 400, login.token, { fileData: "data:image/png;base64,YQ==" });
  await api("POST", "/auth/upload-resume", 400, login.token, { fileData: asPDF("invalid") });
});

test("job lifecycle, application snapshots, recruiter isolation and cascade cleanup", async () => {
  const owner = (await register("company", "owner")).token;
  const other = (await register("company", "other")).token;
  const candidate = await register("candidate", "candidate");
  const { token } = candidate;
  const job = { title: "Developer", category: "Engineering", salary: "100", description: "Build tools" };
  await api("POST", "/jobs", 400, owner, job);
  await api("POST", "/jobs", 403, token, job);
  await api("POST", "/auth/upload-avatar", 200, owner, { fileData: png });
  await api("PUT", "/auth/profile", 200, owner, {
    position: "Recruiter", companyName: "Acme", companyWebsite: "https://example.org",
    companyLocation: "Remote", companySize: "10", companyDescription: "Build tools",
  });
  const jobId = (await api("POST", "/jobs", 201, owner, job)).job._id;
  const jobPath = "/jobs/" + jobId;
  await api("PUT", jobPath, 403, other, { status: "Closed" });
  await api("DELETE", jobPath, 403, other);
  await api("PUT", jobPath, 200, owner, { status: "Closed" });
  assert.equal((await api("GET", "/jobs", 200)).length, 0);
  await api("POST", "/applications", 409, token, { jobId });
  await api("PUT", jobPath, 200, owner, { status: "Active" });
  assert.equal((await api("GET", "/jobs?search=tools", 200)).length, 0);
  assert.equal((await api("GET", "/jobs?search=developer", 200)).length, 1);
  const { resumeUrl } = await api("POST", "/auth/upload-resume", 200, token, { fileData: asPDF(pdf) });
  assert.equal(resumeUrl, "/api/resumes/user/" + candidate.user._id);
  await api("GET", resumeUrl, 401);
  await api("GET", resumeUrl, 403, owner);
  assert.equal(await api("GET", resumeUrl, 200, token), pdf);
  const guest = { jobId, name: "Guest", email: "guest@example.org" };
  await api("POST", "/applications", 401, "invalid", guest);
  await api("POST", "/applications", 403, owner, guest);
  await api("POST", "/applications", 400, null, { ...guest, resumeUrl });
  await api("POST", "/applications", 400, null, { ...guest, resumeUrl: asPDF("invalid") });
  await api("POST", "/applications", 201, null, { ...guest, resumeUrl: asPDF(pdf) });
  const guestAccount = await register("candidate", "guest");
  assert.deepEqual(await api("GET", "/applications/candidate/my-applications", 200, guestAccount.token), []);
  const { applicationId } = await api("POST", "/applications", 201, token, { jobId, resumeUrl });
  await api("POST", "/applications", 409, token, { jobId });
  assert.equal((await api("GET", "/jobs/company/my-jobs", 200, owner))[0].applicantCount, 2);
  const byJob = "/applications/company/job/" + jobId;
  await api("GET", byJob, 403, other);
  await api("GET", byJob, 403, token);
  const apps = (await api("GET", byJob, 200, owner)).applicants;
  const path = apps.find((a) => a._id === applicationId).resumeUrl;
  assert.equal(path, "/api/resumes/application/" + applicationId);
  const guestPath = apps.find((a) => a.email === guest.email).resumeUrl;
  await api("GET", guestPath, 403, guestAccount.token);
  assert.equal(await api("GET", guestPath, 200, owner), pdf);
  const all = await api("GET", "/applications/company/all", 200, owner);
  assert.equal(all.length, 2);
  assert.equal(JSON.stringify(all).includes("private:"), false);
  assert.deepEqual(await api("GET", "/applications/company/all", 200, other), []);
  await api("POST", "/auth/upload-resume", 200, token, { fileData: asPDF(pdf.replace("Test", "New")) });
  await api("DELETE", "/auth/resume", 200, token);
  await api("GET", resumeUrl, 404, token);
  await api("GET", path, 401);
  await api("GET", path, 403, other);
  await api("GET", "/resumes/" + applicationId, 403, other);
  assert.equal(await api("GET", path, 200, owner), pdf);
  const status = "/applications/" + applicationId + "/status";
  await api("PATCH", status, 403, other, { status: "Shortlisted" });
  await api("PATCH", status, 400, owner, { status: "Invalid" });
  await api("PATCH", status, 200, owner, { status: "Interviewing" });
  const mine = "/applications/candidate/my-applications";
  const applications = await api("GET", mine, 200, token);
  assert.equal(applications.length, 1);
  assert.equal(applications[0].status, "Interviewing");
  await api("DELETE", jobPath, 200, owner);
  assert.deepEqual(await api("GET", mine, 200, token), []);
  assert.equal([...assets.keys()].some((id) => id.includes("/resumes/")), false);
});

test("About Us uploads require the administrator password and valid image content", async () => {
  const auth = { "x-about-admin-password": "test-password" };
  const path = "/about/images";
  const upload = { kind: "profile", memberId: "one", fileData: png };
  await api("POST", path, 401, null, upload);
  await api("POST", path, 400, null, { ...upload, fileData: "data:image/png;base64,YQ==" }, auth);
  const image = await api("POST", path, 201, null, upload, auth);
  assert.equal((await api("GET", path, 200)).length, 1);
  await api("DELETE", path + "/" + image._id, 401);
  await api("DELETE", path + "/" + image._id, 200, null, undefined, auth);
  assert.deepEqual(await api("GET", path, 200), []);
});
