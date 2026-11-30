# Data Model: Hosted Demo (011)

This feature adds **no new database tables and no migrations**. It configures the existing models and fills them with demo data.

## Configuration (environment variables)

| Variable | Source in Blueprint | Required | Purpose |
|---|---|---|---|
| `DJANGO_SECRET_KEY` | `generateValue: true` | yes | Signing key; startup fails without it |
| `DATABASE_URL` | `fromDatabase.connectionString` | yes (prod) | Parsed into `DATABASES`; falls back to `DB_*` when absent |
| `DJANGO_DEBUG` | `"False"` | – | Debug off |
| `DJANGO_ALLOWED_HOSTS` / `DJANGO_CSRF_TRUSTED_ORIGINS` | optional | – | `RENDER_EXTERNAL_HOSTNAME` is appended automatically |
| `DJANGO_SECURE_COOKIES` | `"True"` | – | Secure session/CSRF cookies |
| `DJANGO_BEHIND_HTTPS_PROXY` | `"True"` | – | Trust `X-Forwarded-Proto` |
| `DJANGO_NUM_PROXIES` | `"1"` | – | Correct client IP for login throttling |
| `DJANGO_SSL_REDIRECT` **(new)** | `"True"` | – | Redirect HTTP→HTTPS; `/healthz` exempt |
| `DJANGO_HSTS_SECONDS` **(new)** | `"3600"` | – | HSTS max-age; 0 = off (default) |
| `FEEDBACK_FORM_URL` **(new)** | `sync: false` | no | https URL of the external feedback form; link hidden if empty or invalid |
| `DEMO_MODE` **(new)** | `"True"` | – | Allows `seed_demo` to run (and `--reset`); off by default |
| `DEMO_CASHIER_PASSWORD` / `DEMO_MANAGER_PASSWORD` **(new)** | `sync: false` | yes when `DEMO_MODE` | Demo account passwords, entered at setup and never committed |

## Demo roles (Django `Group`s, created by `seed_demo`)

| Group | User | Grants |
|---|---|---|
| Demo Cashier | `demo.cashier` | Everyday selling, payments, customers and stringing; no cost visibility, cancellations, refunds, stock adjustments or backdating. See research R9. |
| Demo Manager | `demo.manager` | Everything the cashier has, plus the sensitive permissions in research R9 |

Neither user is a superuser or has staff (admin site) access.

## Demo dataset

All demo data is built through the existing services, so it follows the existing models' rules.

| Entity | Count (approx.) | Shape |
|---|---|---|
| Product | 24 | SKU prefix `DEMO-`. Covers all categories. ≥1 product at or below its low-stock threshold, ≥1 with zero stock. Initial stock is recorded as stock movements. |
| Customer | 12 | Fictional names and `0917-555-01xx` phone numbers |
| Sale | 60 | Over the last 56 days, including today and yesterday so Home has data. ~85% COMPLETED, ~10% PENDING_PAYMENT (partial payment), ~5% CANCELLED with a reason. Mixed CASH/GCASH payments. Every sale has a fixed `client_transaction_id` (UUIDv5). |
| StringingOrder | 15 | Every status (Received, In Progress, Ready for Pickup, Completed, Cancelled). Some use store string (₱100 discount), some have stencil or grip, some have deposits. |
| PreOrder | 0 | Out of scope (FR-017) |

**Seed marker**: the data counts as seeded when the user `demo.manager` and the product `DEMO-RKT-001` both exist.

**Reset**: deletes business data in reverse dependency order, then reseeds (research R9). It is only allowed when `DEMO_MODE=True`.
