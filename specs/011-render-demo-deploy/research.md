# Research: Hosted Demo on Render (011)

Each item lists the decision, why it was made, and the alternatives that were rejected.

## R1. Topology: one Docker web service serving both the frontend and the API

- **Decision**: One Render **web service** built from a multi-stage `Dockerfile` at the repository root:
  - Stage 1 (Node) runs `npm ci && npm run build` in `frontend/`.
  - Stage 2 (Python) installs the backend and copies `frontend/dist` into it.
  - Django serves `/api/*` and `/admin/*`. WhiteNoise serves the built static assets. A catch-all view returns `index.html` for every other path, so deep links survive a refresh (FR-003).
- **Rationale**:
  - The browser sees one origin, so the existing `SameSite=Lax` session and CSRF cookies work unchanged (FR-001). No CORS setup is needed in production.
  - Docker pins the exact Python and Node versions, which removes any doubt about which Python versions Render's native runtime offers (local development uses 3.15).
- **Alternatives rejected**:
  - *Render static site plus a separate web service, with an `/api` rewrite.* That's two services, and the static site would need a proxying rewrite to an external URL. It adds moving parts for no demo benefit.
  - *Render's native Python runtime building the frontend in the build command.* That depends on Node being present in the Python build image and on Render offering Python 3.15. Docker avoids both assumptions.

## R2. Free tier constraints (verified against Render docs, 2026-11-30)

Facts that shape the design:
- **Free Postgres:**
  - It expires 30 days after creation, with a 14-day grace period to upgrade, after which it is deleted.
  - Storage is 1 GB, there are no backups, and each workspace gets one free database.
- **Free web services:**
  - They have **no shell and no one-off jobs**, and Render may restart them at any time.
  - They sleep when idle, and each workspace gets 750 instance hours per month.
- **Pre-deploy commands need a paid instance type.** This comes from a Render migration guide, so it is a secondary source.

Decisions that follow:
- **Migrations run at container start**: the entrypoint runs `migrate`, then `seed_demo`, then starts gunicorn. If a migration fails, the new instance never passes its health check, so Render keeps the previous deploy live (FR-010).
- **Demo data loads on start**: `seed_demo` runs on every start but does nothing once the data is present. A fresh database seeds itself with no shell needed (FR-011, FR-012).
- **Reset without a shell**: the maintainer runs `python manage.py seed_demo --reset` **from their own machine** against the database's *external* connection string, which the Render dashboard provides (FR-013). A second option is to set `DEMO_RESET_TOKEN` and let the entrypoint reset once when it sees a new token value. It was **rejected** because it is easy to leave set by mistake and adds hidden behaviour.
- **Database expiry**: the README explains how to recreate the database before day 30: delete it and re-sync the Blueprint. The service then reseeds automatically on its next start.

Sources: [Render: Deploy for Free](https://render.com/docs/free), [Render: Rails migration guide (pre-deploy is paid)](https://render.com/articles/how-to-migrate-a-rails-app-from-railway-to-render), [Render Blueprint YAML Reference](https://render.com/docs/blueprint-spec).

## R3. Database connection settings

- **Decision**:
  - The Blueprint passes `DATABASE_URL` from the database's `connectionString` property, which is the internal URL.
  - `config/settings.py` parses `DATABASE_URL` with the standard library (`urllib.parse`) when it is set. Otherwise it falls back to the existing `DB_*` variables, so local development is unchanged.
- **Rationale**: The Blueprint reference documents `connectionString`, `user`, `password` and `database` for Postgres, but `host` and `port` are documented only for services. Parsing one URL avoids that gap and needs no new dependency.
- **Alternatives rejected**:
  - *`dj-database-url`*: a new dependency for 10 lines of parsing.
  - *Individual `fromDatabase` properties*: the `host` property for databases is not documented.

## R4. Host and origin settings

- **Decision**: When Render's `RENDER_EXTERNAL_HOSTNAME` is present, `settings.py` appends it to `ALLOWED_HOSTS` and appends `https://<it>` to `CSRF_TRUSTED_ORIGINS`. Everything else already reads environment variables.
- **Rationale**: Render injects this variable at runtime. Blueprints can't place a service's own URL into another variable, so without this the maintainer would have to fill in the URL by hand after the first deploy, which breaks the "one step" goal (FR-007).

## R5. HTTPS and production security settings

- **Decision**:
  - The Blueprint sets `DJANGO_SECURE_COOKIES=True` and `DJANGO_BEHIND_HTTPS_PROXY=True`, which sets `SECURE_PROXY_SSL_HEADER`, and `DJANGO_NUM_PROXIES=1`.
  - New, environment-gated settings: `DJANGO_SSL_REDIRECT` sets `SECURE_SSL_REDIRECT`, and `DJANGO_HSTS_SECONDS` sets `SECURE_HSTS_SECONDS`. The Blueprint uses `3600`, which is short because this is a throwaway demo domain.
  - `/healthz` is exempt from the HTTPS redirect, so Render's internal health check (plain HTTP) passes.
  - `DJANGO_DEBUG` stays `False`.
- **Rationale**: Covers FR-002 and FR-004. The defaults stay off, so local development is unaffected.
- **Missing secrets**: `SECRET_KEY` already fails fast because it uses `os.environ[...]`. `settings.py` will also refuse to start when `DEBUG=False` and no database configuration is present (FR-009). The Blueprint generates the secret key with `generateValue: true`.

## R6. Application server and static files

- **Decision**:
  - Add **gunicorn**, running 1 worker with 4 threads (`gthread`).
  - Add **WhiteNoise** to serve `collectstatic` output: the Django admin assets plus the Vite `dist/` assets.
- **Rationale**:
  - These are the standard production server and static-file server for Django. Django's `runserver` is not for production, and nothing else in the stack serves files.
  - A single worker keeps the existing local-memory login throttle accurate, since `.env.example` notes that the throttle is per process. It also fits the free instance's 512 MB of memory. About 10 testers are well within 4 threads.
- **Alternatives rejected**:
  - *uvicorn/ASGI*: no async code to benefit.
  - *Shared cache for the throttle*: not needed with one worker.

## R7. Declaring backend dependencies

- **Decision**:
  - Declare the dependencies in `backend/pyproject.toml` (`[project]`, `requires-python = ">=3.14"`).
  - Commit `backend/uv.lock`, generated by `uv lock`.
  - Export a pinned `backend/requirements.txt` for the Docker build.
  - Delete the empty root `requirements.txt`.
  - Pins:
    - Runtime: Django 6.1.3, djangorestframework 3.18.3, django-cors-headers 4.9.0, django-filter 26.2, `psycopg[binary]` 3.3.9, python-dotenv 1.2.4, gunicorn, whitenoise.
    - Development group: ruff 0.17.6.
- **Rationale**: Covers FR-006. The untracked `uv.lock` already exists but is empty. The constitution requires new dependencies to be justified (see R6).
- **Python image**: `python:3.15-slim`, matching local development. The **fallback** is `python:3.14-slim` if any wheel is missing for 3.15 on Linux; that check happens in the first Docker build.

## R8. Feedback link (FR-019)

- **Decision**:
  - Add a new setting, `FEEDBACK_FORM_URL` (environment variable, default empty).
  - Expose it through the existing authenticated `GET /api/auth/me/` response as `feedback_url`, with `null` when unset.
  - The app shell shows a "Give feedback" link in the header next to the sync badge, opening in a new tab with `rel="noopener noreferrer"`. The link is hidden when the value is `null`.
- **Rationale**:
  - A runtime setting means changing the form address only needs an environment variable edit. Vite build-time variables would depend on Render passing environment variables as Docker build args, which couldn't be confirmed.
  - The link is only needed after sign-in, which is exactly when `me` is loaded, so no new endpoint is needed.
- **Validation**: only `https://` URLs are accepted. Any other value is ignored and logged as a warning at startup.
- **Alternative rejected**: *A separate `/api/app-config/` endpoint.* That's an extra endpoint, query and test surface for one value.

## R9. Demo data generation (FR-011, FR-012, FR-014, FR-015)

- **Decision**: A new management command, `seed_demo`, in a new `backend/demo/` app. It contains only the command and its tests, and it builds everything through the existing services:
  - `create_product` with `initial_stock`
  - `restock_product`
  - `create_customer`
  - `checkout_sale` with `sale_date` and `backdate_reason`, plus `cancel_sale`
  - `create_stringing_order` / `take_in_order`, `change_status`, `record_order_payment`, `cancel_stringing_order`
- **Idempotency**:
  - A completed seed is marked by the presence of the demo manager account **and** a product with SKU `DEMO-RKT-001`. If both exist, the command prints "already seeded" and exits 0.
  - Each seeded sale uses a fixed `client_transaction_id` (UUIDv5 from a namespace plus an index), so a re-run after a crash halfway through doesn't duplicate any sale. `checkout_sale` is already idempotent on that ID.
  - The whole seed runs in one `transaction.atomic`, so a failure leaves nothing behind.
- **Reset**: `--reset` deletes every row of business data in reverse dependency order, then reseeds. The data deleted is: payments, events, movements, sale items, sales, stringing orders, pre-orders, customers, products, and the demo users. Because the models use `PROTECT`, the command:
  - refuses to run unless `DEMO_MODE=True` is set in the environment;
  - asks for typed confirmation unless `--yes` is passed.

  This is the one sanctioned exception to "append-only" and it is recorded in Complexity Tracking.
- **Backdating stringing orders**: analytics and the queue use `created_at`, which is set automatically. After creating each seeded order, the command moves its `created_at` / `ready_at` / `completed_at` dates back with a queryset `update()`. This touches seed data only, and the exception is recorded in Complexity Tracking.
- **Roles**: the command creates the groups **Demo Cashier** and **Demo Manager**.
  - **Cashier**:
    - view/add/change on sales, sale items, customers and stringing orders;
    - `sales.finalize_sale`, `sales.record_payment`;
    - view products;
    - `catalog.view_product` without `view_product_cost`.
  - **Manager**: everything the cashier has, plus:
    - `sales.cancel_sale`, `sales.process_refund`, `sales.apply_sale_discount`, `sales.backdate_sale`, `sales.view_sales_reports`;
    - `catalog.adjust_stock`, `catalog.view_product_cost`, add/change on products;
    - `customers.archive_customer`;
    - `stringing.cancel_stringingorder`, `stringing.view_stringing_financials`;
    - restock permissions on inventory.
  - Users are `demo.cashier` and `demo.manager`. Their passwords come from the `DEMO_CASHIER_PASSWORD` / `DEMO_MANAGER_PASSWORD` environment variables (Blueprint `sync: false`, entered at setup). If either is missing, the command fails clearly (FR-016).
- **Data volume**:
  - About 24 products across all categories. One product sits at or below its threshold, and one has zero stock.
  - About 12 fictional customers, using phone numbers in the 0917-555-01xx style.
  - About 60 sales over the last 8 weeks: about 85% completed, 10% pending payment with partial payment, and 5% cancelled.
  - About 15 stringing orders spread across every status, including one cancelled.
- **Determinism**: data comes from a fixed `random.Random(seed)`, so every reset produces the same dataset, which keeps it testable.
- **Alternative rejected**: *Django fixtures (JSON).* They bypass the services, so the stock movements, totals and sale numbers wouldn't be consistent (violates FR-014).

## R10. Pre-orders (FR-017)

- **Decision**: No change. `WorkAreaPlaceholder` already renders "This screen is coming soon." for `/preorders`. A quickstart check confirms it.
