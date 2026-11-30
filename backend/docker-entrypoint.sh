#!/bin/sh
# Container start (specs/011-render-demo-deploy/contracts/seed-demo-command.md).
# A failed migration exits non-zero, so the deploy fails and the previous
# version keeps serving.
set -eu

python manage.py migrate --noinput

case "$(echo "${DEMO_MODE:-False}" | tr '[:upper:]' '[:lower:]')" in
  1|true|yes)
    if [ -n "${DEMO_CASHIER_PASSWORD:-}" ] && [ -n "${DEMO_MANAGER_PASSWORD:-}" ]; then
      python manage.py seed_demo
    else
      echo "WARNING: DEMO_MODE is on but DEMO_CASHIER_PASSWORD or" \
        "DEMO_MANAGER_PASSWORD is empty; skipping demo data." >&2
    fi
    ;;
esac

exec gunicorn config.wsgi \
  --bind "0.0.0.0:${PORT:-8000}" \
  --workers 1 --threads 4 --worker-class gthread \
  --access-logfile -
