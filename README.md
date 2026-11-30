# Ace&Rally POS

Point-of-sale system for the Ace&Rally racket sports shop. It covers sales, inventory, racket stringing orders, customers and analytics.

- **Backend:** Django + Django REST Framework on PostgreSQL (`backend/`)
- **Frontend:** React + TypeScript + Vite (`frontend/`)
- **Specs:** every feature has a spec, plan and task list under `specs/`

## Local development

Prerequisites: Docker, Python 3.14+ with [uv](https://docs.astral.sh/uv/), and Node 22+.

```sh
docker compose up -d                     # PostgreSQL on localhost:5432

cd backend
cp .env.example .env                     # then fill in DJANGO_SECRET_KEY and DB_PASSWORD
uv sync                                  # creates .venv from pyproject.toml / uv.lock
.venv/bin/python manage.py migrate
.venv/bin/python manage.py createsuperuser
.venv/bin/python manage.py runserver 8000

cd ../frontend
npm install
npm run dev                              # http://localhost:5173, /api proxied to :8000
```

Tests and checks:

```sh
cd backend && .venv/bin/python manage.py test && .venv/bin/ruff check .
cd frontend && npm test && npm run lint && npm run typecheck
```

After changing backend dependencies in `backend/pyproject.toml`, refresh the lock file and the pinned list the Docker image installs:

```sh
cd backend && uv lock && uv export --no-dev --no-hashes -o requirements.txt
```

## Demo on Render

The stakeholder demo runs as **one Render web service** (a Docker image that serves both the app screens and the `/api` backend) plus a **Render Postgres** database. Both are described in [`render.yaml`](render.yaml). On every start the service:

1. applies database migrations;
2. loads the demo data if it isn't there yet;
3. starts serving.

### Deploy (about 15 minutes)

1. Push the branch you want to demo to GitHub.
2. In the Render dashboard, choose **New → Blueprint**, then pick this repository and branch.
3. When Render asks for values, enter:
   - `DEMO_CASHIER_PASSWORD` and `DEMO_MANAGER_PASSWORD`: the passwords testers will use. Don't reuse real passwords.
   - `FEEDBACK_FORM_URL`: the `https://` link to your feedback form (for example a Google Form). Leave it empty to hide the "Give feedback" link.
4. Click **Apply**. The first build takes a few minutes. When it finishes, the deploy log ends with `Demo data loaded…` and gunicorn listening.
5. Open the service URL (`https://<name>.onrender.com`) and sign in as `demo.manager` to check it.

Every push to the connected branch redeploys automatically. If a database migration fails, the deploy fails and the previous version keeps running.

### Give testers access

Send testers:

- the service URL;
- one of the two logins:

  | Login | Can do |
  |---|---|
  | `demo.cashier` | Sell, take payments, create customers and stringing orders |
  | `demo.manager` | All of the above, plus cancel sales, refunds, stock changes, cost prices, backdated sales |

- these notes:
  - **Use made-up names and phone numbers only.** Everything is visible to every tester.
  - All testers share one store, so you may see each other's changes.
  - Pre-orders shows "coming soon" on purpose.
  - Use **Give feedback** (top right) to send comments.
  - The first page load after a quiet period can take up to a minute (see the free-tier limits below).

### Reset the demo data

The free tier has no server shell, so you run the reset from your own computer against the database's external address:

1. In Render, open the **ace-rally-demo-db** database and copy its **External Database URL**.
2. Run:

   ```sh
   cd backend
   DEMO_MODE=True DJANGO_SECRET_KEY=reset-only \
   DATABASE_URL='<external database url>' \
   DEMO_CASHIER_PASSWORD='<same as on Render>' DEMO_MANAGER_PASSWORD='<same as on Render>' \
   .venv/bin/python manage.py seed_demo --reset
   ```

3. Type `reset` when asked. This deletes all sales, payments, stock movements, products, customers and stringing orders, then reloads the starting data.

To change a demo password, change it in the Render dashboard. The service restarts and applies the new password.

Every restart (including waking from sleep) re-applies the demo accounts: their passwords, their single demo group and the group permissions are reset, and staff/superuser access is removed. Changes made to `demo.cashier` or `demo.manager` in the Django admin do not survive a restart; create a separate user for anything you want to keep.

If `DEMO_MODE` is on but either demo password is empty, the service still starts but skips loading demo data and logs a warning.

### Free-tier limits

- **Sleeps when idle:** after about 15 minutes with no visitors, the service sleeps. The next visit wakes it, which takes roughly 30–60 seconds.
- **Database expires:** the free database expires **30 days after it is created**. After that, Render allows a 14-day grace period to upgrade, then deletes it and all its data. It is also limited to 1 GB with no backups.
- **To start a new 30-day period:** delete the database in Render, open the Blueprint and choose **Manual Sync** to recreate it, then restart the web service. The demo data reloads automatically, and everything testers entered is gone.
- **To keep the demo running longer:** change `plan: free` to a paid plan for both resources in `render.yaml` and push.

### Environment variables

All settings come from environment variables. See [`backend/.env.example`](backend/.env.example) for the full list with comments. The Render-specific values are set in `render.yaml`.
