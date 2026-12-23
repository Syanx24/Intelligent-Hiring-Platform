# Intelligent Hiring Platform

HireMe is a React and Express hiring portal with separate candidate and recruiter accounts. MongoDB stores jobs, applications and profiles. Cloudinary stores images and uploaded PDFs.

## Local setup

Use Node.js 24, npm and a running MongoDB server. Install from the repository root.

```sh
npm ci --prefix backend
npm ci --prefix frontend
```

For new installations, copy each package’s `.env.example` to `.env` in the same directory. Keep existing files intact. Supply a random backend `JWT_SECRET` and the correct MongoDB connection string. Start each service in a separate terminal.

```sh
npm --prefix backend run dev
npm --prefix frontend run dev
```

The default web and API origins are http://localhost:5173 and http://localhost:5000. Keep the API host consistent with the OAuth callback host so the browser returns the state cookie.

## Checks

```sh
npm --prefix backend test
npm --prefix frontend run build
```

The test runner starts a disposable MongoDB process on loopback. Its first run downloads a MongoDB binary into the backend dependency cache. You can set `MONGOMS_SYSTEM_BINARY` to an installed mongod executable. The suite uses synthetic accounts, a temporary database and simulated GitHub and Cloudinary calls. It never loads the developer .env file.

## Production configuration

- Set `NODE_ENV=production`, `MONGODB_URI`, a random `JWT_SECRET` of at least 32 bytes, and `CLIENT_URL` to a comma-separated list of exact HTTPS frontend origins. Include preview deployments individually if needed. Rotating the JWT secret signs users out.
- Set `VITE_BACKEND_URL` to the HTTPS API origin before building the frontend, or leave it blank for a same-origin reverse proxy. Serve `frontend/dist` with SPA fallback. Never put secrets in Vite variables.
- Run `npm --prefix backend start` behind HTTPS. Set `TRUST_PROXY_HOPS` only when the number of trusted reverse proxy hops is known and direct access is blocked. The default is zero. Configure shared request limits at the proxy for multiple instances. Allow 5 MB JSON requests for uploads.
- Check `/api/health` for liveness and `/api/ready` for database readiness. Ensure the database account can create indexes. If an old installation still has the obsolete unique number index on improvement plans, review that index before rollout. Startup no longer drops database indexes.
- For GitHub sign-in, configure both OAuth credentials and register the exact HTTPS `GITHUB_CALLBACK_URL` ending in `/api/auth/github/callback`. Use a separate OAuth app for development. A verified primary email is required. Existing local accounts must use their original login. `GITHUB_TOKEN` is optional for public summaries.
- Set the three Cloudinary variables for avatar, résumé and About Us uploads. Confirm authenticated raw PDF uploads and signed delivery work in the target Cloudinary account. A completed recruiter profile requires a photo. Without storage, new file uploads are unavailable.
- Set `ROADMAP_ADMIN_IDS` to a comma-separated list of trusted MongoDB account IDs for marking suggestions complete. Anyone can still submit feedback. An empty list disables completion updates.

## Before releasing

Back up MongoDB. Existing public Cloudinary PDF links remain public until migrated. Review those assets, move them to authenticated storage, update application and profile references, and revoke the old links after verification. New uploads use immutable authenticated PDFs. Profile replacement preserves existing submissions. Old MongoDB PDFs remain readable through authenticated API routes. Guest submissions have no account owner and are excluded from account history.

On staging, verify GitHub sign-in, avatar upload, an application with a real PDF, recruiter PDF viewing, and candidate status updates. Verify that another company cannot open the PDF. Monitor failed storage cleanup and reconcile unused assets. Test database restore before opening to real applicants.

## About Us image management

Set `ABOUT_US_ADMIN_PASSWORD` in the backend environment before using the About Us page's image manager. Keep this password on the backend only; the About Us page asks for it once to unlock image controls for the current page session.

Uploaded profile portraits, per-person profile backgrounds, and the page banner background are stored in Cloudinary, with their URLs stored separately in MongoDB. Team names, roles, and social links continue to come from `frontend/src/Data/teamMembers.json`.
