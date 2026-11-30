# Quickstart & Validation: Hosted Demo (011)

## Prerequisites

- Docker installed locally.
- A Render account connected to the GitHub repository.
- A feedback form (for example, a Google Form) and its `https://` link.

## A. Local validation (before pushing)

1. Run the backend tests, including the new ones: `cd backend && python manage.py test`. Expected: all tests pass.
2. Run the frontend checks: `cd frontend && npm run typecheck && npm run lint && npm test`. Expected: all pass.
3. Build the image: `docker build -t ace-rally-demo .` from the repository root. Expected: the build succeeds on `python:3.15-slim`. If a wheel is missing, switch to `python:3.14-slim` per research R7.
4. Run the image against the local Postgres from `docker-compose`, with `DEMO_MODE=True`, both demo passwords, `DJANGO_SECRET_KEY`, and `DATABASE_URL=postgres://ace_admin:…@host.docker.internal:5432/ace_rally_demo`. Keep the SSL redirect off for local HTTP. Expected:
   - the log shows migrations applied, then the seed counts, then gunicorn listening;
   - after a restart, the log says "Demo data already present".
5. Open `http://localhost:<port>/`. The sign-in page loads. Sign in as `demo.cashier`.
6. Open `/sales`, click any sale, and refresh. Expected: the same page loads (SC-004).
7. Open `/api/does-not-exist/`. Expected: a JSON 404, not the app's HTML page.
8. With `FEEDBACK_FORM_URL` set, the "Give feedback" link is visible and opens a new tab. Unset it and restart: the link is gone.

## B. Render deployment (SC-002: under 30 minutes)

1. In Render, choose **New → Blueprint**, pick the repository and branch, and Render reads `render.yaml`.
2. Enter the `sync: false` values: `DEMO_CASHIER_PASSWORD`, `DEMO_MANAGER_PASSWORD`, `FEEDBACK_FORM_URL`.
3. Apply. Expected: the database is created and the web service builds and deploys. The deploy log shows migrations, then the seed, then gunicorn.
4. Visit `http://<service>.onrender.com`. Expected: it redirects to `https://` (FR-002).

## C. Acceptance walk-through (on a phone, off the developer's network)

| Check | Expected | Spec |
|---|---|---|
| Sign in as `demo.cashier` and record a cash sale | Done in under 5 minutes, with no help | SC-001 |
| Home, Sales, Inventory, Stringing, Customers, Analytics | Each shows sample records | SC-003 |
| As the cashier, open a completed sale | No Cancel action | US2-AS2 |
| As `demo.manager`, open the same sale | Cancel is available | US2-AS3 |
| Open Pre-orders | "This screen is coming soon." | FR-017 |
| Open `/sales/<id>` in a fresh tab | Loads after sign-in | FR-003 |
| Click "Give feedback" | The form opens in a new tab | SC-008 |
| Enter a wrong password 11 times | Throttled with the existing message | Edge case |

## D. Reset between feedback rounds

1. In the Render dashboard, open the database and copy its **External Database URL**.
2. Locally, run `cd backend && DEMO_MODE=True DATABASE_URL='<external url>' DJANGO_SECRET_KEY=x DEMO_CASHIER_PASSWORD=… DEMO_MANAGER_PASSWORD=… python manage.py seed_demo --reset`, then type `reset`.
3. Expected: the counts printed match a fresh seed, and the demo logins still work.

## E. Before the free database expires (day 30)

Delete the database in Render, then use **Blueprint → Manual sync** to recreate it, then restart the web service. Expected: the service reseeds automatically. All tester data from the old database is lost.

## F. Secrets check (SC-006)

Run `git grep -nE "DEMO_(CASHIER|MANAGER)_PASSWORD=.+|SECRET_KEY=.{20,}"`. Expected: no matches, apart from placeholders in `.env.example`.

## Validation log (2026-11-30)

- `python:3.15-slim` worked; no fallback to 3.14 was needed. The pinned requirements also install as binary wheels on `linux/amd64` (Render's platform).
- Fresh database: the log showed `Demo data loaded. Products: 24, Customers: 12, Sales: 60, Stringing orders: 15.` After a restart it showed `Demo data already present; nothing to do.`
- As `demo.cashier`: sign-in 200, cancelling a sale 403. As `demo.manager`: the analytics report loads.
- `/sales/12` served `index.html`, `/api/does-not-exist/` returned JSON 404, and hashed `/assets/*` files were sent as `immutable`.
- Deviation: the frontend build stage uses Node 24 LTS instead of 22.

### Review fixes (2026-11-30, after /code-review)

- `/api/auth/me` (no slash) → 301 to `/api/auth/me/`; unknown `/api/nope` → JSON 404.
- `DATABASE_URL` query parameters (for example `?sslmode=require`) are passed to the driver as connection options.
- Manifest static storage is turned on only by `DJANGO_MANIFEST_STATIC` (set in the Dockerfile), so local runs and tests with DEBUG off no longer need `collectstatic`.
- With `DEMO_MODE=True` and an empty demo password, the container logs a warning, skips seeding and still starts.
- `/index.html` is sent `no-cache`; only Vite `/assets/*-<hash>.*` and Django `*.<12 hex>.*` files are `immutable` (`favicon.svg` stays `max-age=60`).
- Backdated demo sales now also backdate their items, events, payments and stock movements.
