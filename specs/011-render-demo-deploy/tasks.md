---
description: "Task list for 011 Hosted Demo for Stakeholder Testing"
---

# Tasks: Hosted Demo for Stakeholder Testing

**Input**: Design documents in `/specs/011-render-demo-deploy/`: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Included. The constitution (Principle II) requires tests for every behaviour that touches money, stock or access, and the plan's Constitution Check lists them.

**Organization**: One phase per user story, after a shared foundation.
- US1: tester opens the link and uses the POS (P1, the MVP).
- US2: realistic data and role differences (P1).
- US3: maintainer deploys, redeploys and resets (P2).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1 / US2 / US3

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Declare dependencies and add the deployment scaffolding (FR-006; research R6, R7).

- [X] T001 Add a `[project]` table to `backend/pyproject.toml`:
  - `name = "ace-rally-pos"`, `requires-python = ">=3.14"`;
  - dependencies pinned with `==`: Django 6.1.3, djangorestframework 3.18.3, django-cors-headers 4.9.0, django-filter 26.2, `psycopg[binary]` 3.3.9, python-dotenv 1.2.4, plus the current stable gunicorn and whitenoise;
  - a `[dependency-groups] dev = ["ruff==0.17.6"]` group.
- [X] T002 Regenerate `backend/uv.lock` with `uv lock`. Export pinned runtime dependencies (no dev group, no hashes required) to `backend/requirements.txt` with `uv export --no-dev --no-hashes -o requirements.txt`. Install them into `backend/.venv`.
- [X] T003 [P] Delete the empty root `requirements.txt`.
- [X] T004 [P] Create a root `.dockerignore` that excludes:
  - `**/node_modules`, `**/.venv`, `**/__pycache__`, `**/.ruff_cache`, `frontend/dist`;
  - `**/.env`, `.git`, `Documentation`, `specs`, `**/.DS_Store`.
- [X] T005 Create the `demo` app skeleton:
  - `backend/demo/__init__.py`, `backend/demo/apps.py` (`DemoConfig`, no models);
  - `backend/demo/management/__init__.py`, `backend/demo/management/commands/__init__.py`;
  - `backend/demo/seed/__init__.py`, `backend/demo/tests/__init__.py`;
  - register `"demo"` in `INSTALLED_APPS` in `backend/config/settings.py`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Production settings that every story depends on (research R3, R4, R5, R6; data-model.md, Configuration).

**⚠️ CRITICAL**: Finish this phase before starting any story phase.

- [X] T006 Write tests in `backend/config/tests/test_settings.py` (create `backend/config/tests/__init__.py`). Factor the parsing into pure helpers so the tests don't need to reload the settings module. Cover:
  - `parse_database_url()`: a `postgres://` / `postgresql://` URL maps to ENGINE/NAME/USER/PASSWORD/HOST/PORT, and the password is percent-decoded;
  - an unsupported scheme raises `ImproperlyConfigured`;
  - `build_hosts()`: appends `RENDER_EXTERNAL_HOSTNAME` to allowed hosts, and `https://<host>` to CSRF trusted origins;
  - `feedback_url_from_env()`: returns an `https://` URL as-is, and returns `None` for empty, `http://` or garbage values.
- [X] T007 Implement those helpers in `backend/config/env.py` and use them in `backend/config/settings.py`. Covers the variables in data-model.md (Configuration): `DATABASE_URL`, `RENDER_EXTERNAL_HOSTNAME`, `FEEDBACK_FORM_URL`, `DEMO_MODE`.
  - `DATABASES` comes from `DATABASE_URL` when it is set; otherwise from the existing `DB_*` variables.
  - When `DEBUG` is False and neither `DATABASE_URL` nor `DB_NAME` is set, raise `ImproperlyConfigured` (FR-009).
  - `FEEDBACK_FORM_URL`: log a warning when the value is set but invalid.
  - `DEMO_MODE` defaults to False.
- [X] T008 Add HTTPS and static settings to `backend/config/settings.py`:
  - `SECURE_SSL_REDIRECT` from `DJANGO_SSL_REDIRECT`, default False;
  - `SECURE_REDIRECT_EXEMPT = [r"^healthz$"]`;
  - `SECURE_HSTS_SECONDS` from `DJANGO_HSTS_SECONDS`, default 0;
  - `whitenoise.middleware.WhiteNoiseMiddleware` directly after `SecurityMiddleware`;
  - `STATIC_ROOT = BASE_DIR / "staticfiles"`;
  - `FRONTEND_DIST` from env `FRONTEND_DIST_DIR`, default `BASE_DIR.parent / "frontend" / "dist"`;
  - `WHITENOISE_ROOT = FRONTEND_DIST` only when that directory exists, so Vite's `assets/`, `favicon.svg` and the other built files are served from the site root;
  - `STORAGES["staticfiles"]` set to WhiteNoise's `CompressedManifestStaticFilesStorage` only when DEBUG is False.
- [X] T009 [P] Document every new variable from data-model.md (Configuration) in `backend/.env.example`, each with a placeholder value and a one-line comment:
  - `DATABASE_URL`, `DJANGO_SSL_REDIRECT`, `DJANGO_HSTS_SECONDS`;
  - `FEEDBACK_FORM_URL`, `DEMO_MODE`;
  - `DEMO_CASHIER_PASSWORD`, `DEMO_MANAGER_PASSWORD`.

**Checkpoint**: `cd backend && python manage.py test config` passes, and local `runserver` still works with the existing `.env`.

---

## Phase 3: User Story 1 - Tester opens the link and uses the POS (Priority: P1) 🎯 MVP

**Goal**: One HTTPS origin serves the SPA and the API, deep links survive a refresh, and a "Give feedback" link is available. The app is packaged as a container described by a Blueprint.

**Independent Test**: Follow quickstart.md A (steps 3–8):
- build and run the image;
- sign in;
- refresh `/sales/<id>`;
- `/api/does-not-exist/` returns JSON 404;
- the feedback link shows and hides depending on whether it is set.

### Tests for User Story 1

- [X] T010 [P] [US1] Write routing tests in `backend/config/tests/test_spa_routing.py`, per contracts/http-routing.md. Use `override_settings` with a temp `FRONTEND_DIST` containing a stub `index.html`. Cover:
  - `GET /healthz` → 200 `ok`, with no DB queries and no redirect even when `SECURE_SSL_REDIRECT=True`;
  - `GET /sales/12` → 200, serves `index.html`, `Cache-Control: no-cache`;
  - `GET /api/nope/` → 404 JSON, not the HTML page;
  - `POST /sales/12` → 404 or 405;
  - with `SECURE_SSL_REDIRECT=True`, plain `GET /sales/12` → 301 to `https://`;
  - when `index.html` is missing, the fallback returns 404 instead of erroring.
- [X] T011 [P] [US1] Add `feedback_url` cases to `backend/accounts/tests/test_auth_api.py`:
  - `GET /api/auth/me/` returns the URL when the setting is an `https://` URL;
  - returns `null` when the setting is unset;
  - does not affect existing fields.
- [X] T012 [P] [US1] Write `frontend/src/layouts/FeedbackLink.test.tsx`:
  - the link renders with `target="_blank"` and `rel="noopener noreferrer"` and an accessible name "Give feedback" when `user.feedback_url` is set;
  - nothing renders when it is `null`.

### Implementation for User Story 1

- [X] T013 [US1] Implement `healthz` and `spa_index` in `backend/config/spa.py`:
  - `healthz`: no DB access.
  - `spa_index`: GET/HEAD only; reads `settings.FRONTEND_DIST / "index.html"`; `Cache-Control: no-cache`; raises Http404 if the file is missing.
- [X] T014 [US1] Wire up `backend/config/urls.py`:
  - add `path("healthz", healthz)`;
  - add an `api/` catch-all that returns a DRF-style JSON 404, after the existing `api/` includes;
  - add a final `re_path(r"^(?!api/|admin/|static/).*$", spa_index)`.
- [X] T015 [US1] Add a `feedback_url` read-only field to `CurrentUserSerializer` in `backend/accounts/serializers.py`, sourced from `settings.FEEDBACK_FORM_URL` (already validated by T007).
- [X] T016 [P] [US1] Add `feedback_url: string | null` to the `CurrentUser` type in `frontend/src/api/auth.ts`. Update any test fixtures or factories that build `CurrentUser` objects so `tsc -b` passes.
- [X] T017 [US1] Create `frontend/src/layouts/FeedbackLink.tsx`. It reads `useAuth().user?.feedback_url` and renders a shared-style link with the lucide `MessageSquare` icon. Render it next to `<SyncPill />` in `frontend/src/layouts/PageHeader.tsx`, with styles in the existing shell stylesheet `frontend/src/styles/components/_shell.scss`. It must fit at 360 px width.
- [X] T018 [US1] Create a multi-stage root `Dockerfile`:
  - **Stage `frontend`**: `node:22-slim`, `WORKDIR /app/frontend`, copy the package files, `npm ci`, copy `frontend/`, `npm run build`.
  - **Stage `runtime`**: `python:3.15-slim`; env `PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1`; `pip install --no-cache-dir -r backend/requirements.txt`; copy `backend/` to `/app/backend`; copy `--from=frontend /app/frontend/dist` to `/app/frontend/dist`.
  - Run `python manage.py collectstatic --noinput` with a throwaway build-time `DJANGO_SECRET_KEY` and `DATABASE_URL`, which collectstatic doesn't connect to.
  - Run as a non-root user and `ENTRYPOINT ["/app/backend/docker-entrypoint.sh"]`.
- [X] T019 [US1] Create `backend/docker-entrypoint.sh` (`set -euo pipefail`, executable bit set in git), following contracts/seed-demo-command.md:
  - `python manage.py migrate --noinput`;
  - `python manage.py seed_demo` only if `DEMO_MODE` is `True`;
  - `exec gunicorn config.wsgi --bind 0.0.0.0:${PORT:-8000} --workers 1 --threads 4 --worker-class gthread --access-logfile -`.
  - Until T026 lands, guard the seed call with `if python manage.py help seed_demo >/dev/null 2>&1`.
- [X] T020 [US1] Create root `render.yaml` exactly as in contracts/render-blueprint.md. Check each key against https://render.com/docs/blueprint-spec, in particular `runtime: docker`, `dockerfilePath`, `dockerContext`, `healthCheckPath`, `fromDatabase.property: connectionString`, `generateValue` and `sync: false`.
- [X] T021 [US1] Validate locally per quickstart.md A, steps 3–8:
  - `docker build -t ace-rally-demo .`. If a wheel fails on 3.15, switch the base image to `python:3.14-slim` and record this in research.md R7.
  - Run against the docker-compose Postgres using a separate `ace_rally_demo` database.
  - Confirm sign-in, deep-link refresh, the API JSON 404, and the feedback link shown and hidden.

**Checkpoint**: US1 works with an empty database. You can sign in with a manually created superuser and get a working single-origin app.

---

## Phase 4: User Story 2 - Tester sees realistic data and role differences (Priority: P1)

**Goal**: The idempotent `seed_demo` command creates two demo roles and users and a consistent sample dataset through the existing services. Covers FR-011, FR-012, FR-014, FR-015, FR-016; data-model.md (Demo roles, Demo dataset); contracts/seed-demo-command.md.

**Independent Test**:
- Run `seed_demo` on an empty database, then run it again: row counts are unchanged.
- Sign in as `demo.cashier`: the Home, Sales, Inventory, Stringing, Customers and Analytics screens show data, and a completed sale has no Cancel action.
- Sign in as `demo.manager`: the same sale can be cancelled.

### Tests for User Story 2

- [X] T022 [P] [US2] Write `backend/demo/tests/test_seed_demo.py`, following contracts/seed-demo-command.md. Use `override_settings(DEMO_MODE=...)` and patched environment passwords. Cover:
  - **Refusals**: with `DEMO_MODE` off, the command exits 1 and changes nothing; with either password missing, it exits 1, names the variable, and doesn't print the password.
  - **First run**: creates the users `demo.cashier` / `demo.manager` and the groups from data-model.md (Demo roles); neither user is staff or superuser.
  - **Dataset**: counts in the ranges from data-model.md (Demo dataset). Every product category is present; at least one product is low-stock and one is out of stock; sales cover COMPLETED, PENDING_PAYMENT and CANCELLED; stringing orders cover every status; sale dates span at least 6 weeks and include today.
  - **Consistency**: each product's `stock_quantity` equals the sum of its movements' `quantity_change` (FR-014).
  - **Second run**: every model's row count is unchanged (SC-005), and the passwords are updated from the environment.
  - **Permissions**: `demo.cashier.has_perm("sales.cancel_sale")` is False and `demo.manager.has_perm("sales.cancel_sale")` is True. The same check applies to `catalog.view_product_cost`, `sales.process_refund` and `catalog.adjust_stock`.
  - **Rollback**: a failure injected halfway through (patch one seeding step to raise) leaves zero demo rows.
- [X] T023 [P] [US2] Add an API-level role test in `backend/demo/tests/test_demo_roles_api.py`: after seeding, `POST /api/sales/<completed id>/cancel/` returns 403 for `demo.cashier` and 200 for `demo.manager` (US2-AS2 and AS3).

### Implementation for User Story 2

- [X] T024 [P] [US2] Implement `ensure_roles()` and `ensure_users(cashier_password, manager_password)` in `backend/demo/seed/roles.py`, per data-model.md (Demo roles) and research R9:
  - permissions are looked up by `app_label.codename`;
  - a missing codename raises a clear error;
  - `set_password` runs on every call;
  - both users are added to their groups.
- [X] T025 [P] [US2] Implement the dataset builders, all deterministic via a passed `random.Random(20261130)` and all built through the existing services (research R9):
  - `backend/demo/seed/catalog.py`: about 24 `DEMO-`-prefixed products across every `Product.Category`, created with `catalog.services.create_product(initial_stock=...)`. `DEMO-RKT-001` is the marker product.
  - `backend/demo/seed/customers.py`: about 12 fictional customers created with `customers.services.create_customer`, using `0917-555-01xx` phone numbers (FR-015).
  - `backend/demo/seed/sales.py`: about 60 sales over the last 56 days, created with `sales.services.checkout_sale`, using `sale_date`, `backdate_reason="Demo data"`, `payment=` for full or partial payments, and a UUIDv5 `client_transaction_id` per index. About 3 sales are cancelled with `cancel_sale`. Stock must never be oversold: products chosen to be low or out of stock are brought to their target level last, through sales or a `restock_product`.
  - `backend/demo/seed/stringing.py`: about 15 orders created with `take_in_order` / `create_stringing_order`. Each is moved through `change_status` to its target status, deposits and payments use `record_order_payment`, and one order is cancelled with `cancel_stringing_order`. Afterwards, `QuerySet.update()` backdates `created_at`, `ready_at` and `completed_at` (the justified exception in the plan's Complexity Tracking).
- [X] T026 [US2] Implement `backend/demo/management/commands/seed_demo.py`, following contracts/seed-demo-command.md:
  - check `settings.DEMO_MODE` and the two password variables;
  - check the seed marker (user `demo.manager` and product `DEMO-RKT-001`); if both exist, re-set the passwords and print "Demo data already present; nothing to do.";
  - otherwise run `ensure_roles`, `ensure_users`, catalog, customers, sales and stringing inside one `transaction.atomic()`, acting as `demo.manager`;
  - print counts per entity; exit codes as in the contract;
  - each public function has a docstring stating its side effects.
- [X] T027 [US2] Remove the temporary `help seed_demo` guard from `backend/docker-entrypoint.sh` (T019), so the command always runs when `DEMO_MODE=True`.

**Checkpoint**: `python manage.py test demo` passes. In the local container from T021, a fresh database seeds on start, and a restart prints "already present".

---

## Phase 5: User Story 3 - Maintainer deploys, redeploys and resets (Priority: P2)

**Goal**: Reset in one action, documented deployment, and free-tier limits documented. Covers FR-013, FR-018, FR-020 and quickstart.md B, D, E.

**Independent Test**:
- `seed_demo --reset --yes` on a database containing tester-made sales returns the row counts to those of a fresh seed, and the demo logins still work.
- Following the README on a clean Render account produces a working deployment.

### Tests for User Story 3

- [X] T028 [P] [US3] Add reset tests to `backend/demo/tests/test_seed_demo.py`:
  - `--reset` without `--yes` and a wrong typed answer leaves the data unchanged;
  - `--reset --yes` after extra tester activity (a new sale, a new customer, a stringing order) produces row counts equal to a fresh seed;
  - with `DEMO_MODE` off, `--reset` refuses and exits 1.

### Implementation for User Story 3

- [X] T029 [US3] Implement `reset_demo_data()` in `backend/demo/seed/reset.py`, per data-model.md (Reset) and research R9:
  - inside one `transaction.atomic()`, delete in reverse dependency order: payments and refunds; sale, product, customer, stringing and pre-order event and history tables; inventory movements (reversals before originals); sale items; sales; stringing orders; pre-orders; customers; products; then the demo users.
  - Groups are kept.
  - Find the tables to delete from by importing each app's models; no raw SQL.
  - Wire it into `seed_demo` through the `--reset` and `--yes` options: prompt for the typed word `reset`, then reseed.
- [X] T030 [US3] Rewrite the root `README.md`, keeping it concise. Sections:
  - project overview and local development (docker-compose, backend and frontend run commands, tests);
  - **Deploy the demo on Render** (quickstart.md B);
  - **Give testers access**: the link, the two logins, "use made-up data only", the shared-data warning, the feedback link;
  - **Reset demo data** (quickstart.md D);
  - **Free-tier limits**: sleeps after inactivity with a slow first load; database expires 30 days after creation with a 14-day grace period, then is deleted; 1 GB; no backups; how to recreate (quickstart.md E); how to move to paid by changing `plan:` in `render.yaml`;
  - **Environment variables**: point to `backend/.env.example`.

**Checkpoint**: all three stories work independently, and the README alone is enough to deploy (SC-002).

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T031 [P] Run `ruff check` and `ruff format --check` in `backend/`, and `npm run lint && npm run typecheck && npm test` in `frontend/`. Fix any findings in the files touched by this feature.
- [X] T032 [P] Run the full backend suite with `cd backend && python manage.py test`. Confirm there are no regressions and that coverage of the `services.py` modules is unchanged.
- [X] T033 Run the secrets check (quickstart.md F, SC-006) over the whole repository. Confirm that `backend/.env` is still git-ignored and not staged.
- [X] T034 Confirm the `/preorders` placeholder still renders "This screen is coming soon." (FR-017) using the existing test in `frontend/src/pages/placeholders/WorkAreaPlaceholder.test.tsx`. Add an assertion there if it isn't already covered.
- [X] T035 Do a full run of quickstart.md A against the final image and record any deviations in `specs/011-render-demo-deploy/quickstart.md`. The Render steps (B–E) are run by the maintainer after merge.

---

## Dependencies & Execution Order

- **Setup (T001–T005)** → **Foundational (T006–T009)** → all story phases.
- **US1 (T010–T021)** depends only on Foundational. It is the MVP.
- **US2 (T022–T027)** depends on Foundational and on T005. It can be built in parallel with US1. T027 needs T019 (from US1) and T026.
- **US3 (T028–T030)** needs the `seed_demo` command (T026). T030 (README) needs the final Docker and Blueprint details (T018–T020).
- **Polish (T031–T035)** comes after the stories you want to ship.

Within each story, write the tests (and see them fail) before implementing. Helpers come before the command, and the command before the entrypoint wiring.

## Parallel Examples

- **Setup**: T003, T004 together after T001–T002.
- **US1 tests**: T010, T011, T012 together. Then T013→T014 (same area), and T015, T016 in parallel.
- **US2**: T022, T023 (tests) and T024, T025 (separate seed modules) in parallel. Then T026, then T027.
- **US3**: T028 alongside T029. T030 is independent of the code.

## Implementation Strategy

1. **MVP**: Setup + Foundational + US1. That alone gives a deployable single-origin demo, signed into with a manually created account.
2. **Add US2** so testers see populated screens and the role differences. This is the first version worth sending to stakeholders.
3. **Add US3** for reset and documentation before the second feedback round.
4. Before merge (per CLAUDE.md), run `/code-review` and `/security-review`.
