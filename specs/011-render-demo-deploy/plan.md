# Implementation Plan: Hosted Demo for Stakeholder Testing

**Branch**: `011-render-demo-deploy` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/011-render-demo-deploy/spec.md`

## Summary

Put the whole POS on Render's free tier behind one HTTPS address, so stakeholders can sign in with demo accounts, test, and send feedback.

- **Packaging**: a multi-stage Dockerfile builds the Vite frontend and packages it with Django. Django serves the API, WhiteNoise serves the static assets, and a single-page-app fallback view serves `index.html` for deep links. Gunicorn runs the app.
- **Infrastructure**: `render.yaml` declares the web service and a free Postgres database.
- **Startup**: the container runs migrations, then an idempotent `seed_demo` command, then serves. Free instances have no pre-deploy step and no shell.
- **Small code changes**:
  - settings for `DATABASE_URL`, the Render host name, the HTTPS redirect and HSTS;
  - a `feedback_url` field on `/api/auth/me/`, and a "Give feedback" link in the app header;
  - declared, pinned backend dependencies;
  - README instructions for deploying, resetting and testing.

## Technical Context

**Language/Version**:
- Python 3.15 in the `python:3.15-slim` image (fallback 3.14; see research R7).
- TypeScript 5 / Node 24 LTS (`node:24-slim`) for the frontend build stage.

**Primary Dependencies**:
- Existing: Django 6.1.3, DRF 3.18.3, django-filter 26.2, django-cors-headers 4.9.0, psycopg 3.3.9, python-dotenv 1.2.4.
- **New**: gunicorn and whitenoise (justified in research R6).
- Frontend: unchanged.

**Storage**: PostgreSQL. Render free tier: 1 GB, expires after 30 days, no backups. No schema changes.

**Testing**: Django `manage.py test` (per-app `tests/` packages) and Vitest. Manual validation follows `quickstart.md`.

**Target Platform**:
- Render free web service (Docker, Linux, 512 MB) plus Render free Postgres.
- Browsers: current Chrome, Safari and Edge on laptops and phones.

**Project Type**: Web application (Django `backend/` and React `frontend/`) packaged as one container.

**Performance Goals**: Once the app is awake, 95% of ordinary actions finish within 2 s with up to 10 simultaneous testers (SC-007). The first request after the app has been asleep is excluded.

**Constraints**:
- No shell and no pre-deploy step on the free tier.
- Single origin, so the `SameSite=Lax` cookies work.
- No secrets committed.
- One gunicorn worker, so the in-memory login throttle stays accurate.

**Scale/Scope**: About 10 testers. About 24 products, 12 customers, 60 sales and 15 stringing orders of seed data.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle / Constraint | Assessment | Status |
|---|---|---|
| **I. Code Quality**: layering, atomicity, static checks | `seed_demo` only calls existing service functions and runs in one `transaction.atomic`. Settings changes are environment-driven. Ruff, `tsc -b` and eslint must pass. The new `demo` app holds no domain logic. | ✅ |
| **II. Testing**: money, stock, access | New tests: `DATABASE_URL` parsing; SSL redirect exempting `/healthz`; SPA fallback (deep link → index, `/api/x` → JSON 404, POST not falling back); `me.feedback_url` (set, unset, non-https); `seed_demo` refusals, idempotency (row counts unchanged on a re-run), stock consistent with movements after seeding, role permissions (cashier can't cancel, manager can), `--reset`. Frontend: link shown and hidden. | ✅ |
| **III. UX Consistency** | The feedback link uses the shared header and button styles; no new screens. Pre-orders placeholder unchanged. | ✅ |
| **IV. Performance** | Checkout path unchanged. WhiteNoise serves hashed, cached assets. Expected impact on the API latency budgets is none, apart from free-tier cold starts, which are documented. | ✅ |
| Append-only history | `seed_demo --reset` deletes business data, and seed backdating changes `created_at` on demo stringing orders. Both are justified below and limited to `DEMO_MODE`. | ⚠️ Justified |
| Security: env secrets, permissions | Secrets are generated or entered in the Render dashboard. HTTPS redirect, secure cookies and HSTS are on. Demo users get group permissions with no superuser or staff access. | ✅ |
| Stack: new dependencies justified | gunicorn and whitenoise: research R6. | ✅ |

**Post-design re-check (after Phase 1)**: no new violations. The contracts keep `/api` behaviour unchanged apart from one added field.

## Project Structure

### Documentation (this feature)

```text
specs/011-render-demo-deploy/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── http-routing.md
│   ├── seed-demo-command.md
│   └── render-blueprint.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
Dockerfile                      # NEW: multi-stage (node build → python runtime)
.dockerignore                   # NEW
render.yaml                     # NEW: Blueprint (contracts/render-blueprint.md)
requirements.txt                # DELETE (empty; replaced by backend/requirements.txt)
README.md                       # deploy, reset, tester instructions, free-tier limits

backend/
├── pyproject.toml              # add [project] dependencies, dev group
├── uv.lock                     # commit (regenerated)
├── requirements.txt            # NEW: pinned export for Docker
├── docker-entrypoint.sh        # NEW: migrate → seed_demo → gunicorn
├── .env.example                # document new variables
├── config/
│   ├── settings.py             # DATABASE_URL, RENDER_EXTERNAL_HOSTNAME, SSL/HSTS, WhiteNoise, FEEDBACK_FORM_URL, DEMO_MODE
│   ├── urls.py                 # /healthz, SPA fallback (last)
│   ├── spa.py                  # NEW: index.html fallback + healthz views
│   └── tests/                  # NEW: test_settings_db_url.py, test_spa_routing.py
├── accounts/
│   ├── serializers.py          # CurrentUserSerializer.feedback_url
│   └── tests/test_auth_api.py  # feedback_url cases
└── demo/                       # NEW app (no models)
    ├── apps.py
    ├── management/commands/seed_demo.py
    ├── seed/                   # roles.py, catalog.py, customers.py, sales.py, stringing.py, reset.py
    └── tests/test_seed_demo.py

frontend/src/
├── api/auth.ts (or types)      # CurrentUser.feedback_url
└── layouts/
    ├── FeedbackLink.tsx        # NEW
    ├── FeedbackLink.test.tsx   # NEW
    └── AppLayout.tsx           # render <FeedbackLink/> beside <SyncPill/>
```

**Structure Decision**: Keep the existing `backend/` + `frontend/` web-app layout. Deployment files go at the repository root, because the Docker build context needs both folders. Seed code lives in its own `demo` app so the domain apps stay free of demo concerns, and the seed is split into modules to stay under the ~500-line file limit.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| `seed_demo --reset` deletes finalized sales, payments and movements (append-only rule) | Testers' changes have to be wiped between feedback rounds (FR-013) | Dropping and recreating the database means a manual Render dashboard step and loses the 30-day clock. Reversing every record would leave the clutter testers then see. Mitigations: guarded by `DEMO_MODE=True` (off by default), typed confirmation, runs only from the maintainer's machine. |
| Seed backdates timestamps with `QuerySet.update()`: `created_at` / `ready_at` / `completed_at` / `paid_in_full_at` / `cancelled_at` on demo stringing orders, `created_at` / `finalized_at` / `cancelled_at` on past demo sales, plus `created_at` on their items and events, `payment_date` / `created_at` on their payments, and `movement_date` on their stock movements | Analytics and the stringing queue key on `created_at`. Without backdating, all demo orders would be "today" and the trends empty (US2-AS1). | Adding a `received_at` override parameter to `create_stringing_order` would change production service behaviour just for demo data. |
| Container start runs `migrate` (instead of a pre-deploy step) | Render free instances don't support pre-deploy commands | Paying for an instance only to get pre-deploy goes against the free-tier decision. A failed migration still fails the deploy and keeps the previous version live. |
