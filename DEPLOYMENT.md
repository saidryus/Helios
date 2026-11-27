# Helios deployment

Target architecture: React frontend on Vercel, Express backend as Vercel Functions, MongoDB Atlas in Singapore (`ap-southeast-1`), function region `sin1`.

This is a migration of the existing system, not a rewrite. The local development setup stays intact.

## What is prepared in the repo

- `server/app.js` — Express app with all existing routes; no `listen()`.
- `server/api/index.js` — Vercel Function handler with a cached Mongoose connection.
- `server/server.js` — local dev entrypoint, now using `server/app.js`.
- `server/vercel.json` — `sin1`, 1024 MB, 30s max duration, catch-all rewrite to the function.
- `client/vercel.json` — SPA rewrite plus safe cache headers for `sw.js` and hashed assets.
- `client/src/index.js` — service worker registers only in production, preventing dev HMR reload loops.
- `client/public/sw.js` — network-first navigation, cache-first hashed assets, no API caching.
- `client/.env.production` — API URL intentionally blank; set `REACT_APP_API_URL` in Vercel.
- `server/scripts/migrate-local-to-atlas.js` — safe one-way copy from local MongoDB to Atlas.

## 1. MongoDB Atlas

Create an **M0 Free** cluster in **AWS Singapore (`ap-southeast-1`)**. Keep the database name `helios`.

Add an Atlas user with read/write access to that database and allow Vercel egress (or `0.0.0.0/0` temporarily during setup).

Get the SRV connection string, e.g.:

```
mongodb+srv://USER:PASSWORD@cluster.mongodb.net/helios?retryWrites=true&w=majority
```

Do not put this in the frontend. It belongs only in the backend Vercel project and in your local shell for migration.

## 2. Migrate existing data

From `server/`, with the local dev server stopped:

```bash
# dry run — reads everything, writes nothing
MONGO_URI_ATLAS="mongodb+srv://..." MIGRATE_DRY_RUN=1 npm run migrate:atlas

# real copy
MONGO_URI_ATLAS="mongodb+srv://..." npm run migrate:atlas
```

The script copies every non-system collection, preserves `_id` values, recreates indexes, and never deletes or overwrites the local database. Existing users, food logs, FoodCache, saved foods, saved meals, weight, steps, workouts, sessions, and run logs are included.

Verify counts in Atlas before proceeding.

## 3. Backend Vercel project

Create a new project named `helios-api` with root directory `server`:

```bash
cd server
vercel
vercel env add MONGO_URI production
vercel env add JWT_SECRET production
vercel env add GROQ_API_KEY production
vercel env add GROQ_MODEL production
vercel env add TAVILY_API_KEY production
vercel --prod
```

Values:

| Variable | Value |
| --- | --- |
| `MONGO_URI` | Atlas SRV string from step 1 |
| `JWT_SECRET` | Same secret used locally, or a new strong random string if you also re-issue tokens |
| `GROQ_API_KEY` | Backend only |
| `GROQ_MODEL` | `openai/gpt-oss-20b` |
| `TAVILY_API_KEY` | Backend only |

In the Vercel project settings, set:

- Function region: **Singapore (`sin1`)**
- Fluid Compute: **enabled** where supported

Record the production API URL, e.g. `https://helios-api.vercel.app`.

## 4. Frontend Vercel project

Create a new project named `helios-web` with root directory `client`:

```bash
cd client
vercel
vercel env add REACT_APP_API_URL production
vercel --prod
```

`REACT_APP_API_URL` must be the backend URL from step 3, with no trailing `/api`:

```
https://helios-api-jla1.vercel.app
```

`client/src/api.js` already applies it as the Axios base URL.

## 5. Validation

- [x] Existing users can log in with their current passwords — `sa8d` logged in
- [x] User accounts and historical data are present in Atlas — 79 documents across 12 collections copied
- [x] Food journal resolves lines in this order: local → FoodCache → Groq → Tavily+Groq
- [x] FoodCache works — `Reese Peanut Buttercup 20g` resolved as `cached` with `source=groq`
- [x] Manual nutrition corrections survive a reload — dedup by `lineKey` returned the corrected record (999 kcal) with the same `_id`
- [x] Recognition failures leave the journal usable — incomplete/unresolved lines return clean statuses
- [x] All documented API routes respond from Vercel Functions — login, user, foodlog, foods, terminal checked
- [x] PWA is installable — `/manifest.json` and `/sw.js` return 200
- [x] Offline static assets still load; navigation is not served from a stale shell — service worker is network-first for navigation
- [x] No API response or user data is cached by the service worker
- [x] Protected routes reject missing/invalid JWTs — unauthenticated `/api/user/me` returned 401
- [x] No production request depends on the local machine
- [x] Login latency measured: 198, 189, 190, 197, 192 ms warm; 344 ms after 60 s idle

## Deployed URLs

| Service | Project | URL |
| --- | --- | --- |
| API | `helios-api` | https://helios-api-jla1.vercel.app |
| Web | `helios-web` | https://helios-web-jla1.vercel.app |

Both projects have Vercel Authentication protection disabled so the public SPA and API are reachable.

## Notes

- Do not change bcrypt or JWT validation to speed up login.
- Keep Groq and Tavily keys on the backend only.
- Local development can continue using `server/.env` with local MongoDB.
- Atlas shows the `0.0.0.0/0` access entry as temporary (auto-deletion after ~6 hours on free clusters). Re-add it or replace it with a stable Vercel egress range before relying on production long-term.
- The account-creation setup key is still `aengine2024` in `server/routes/auth.js`; rotate it deliberately, not as part of deployment.
