# Contract: `python manage.py seed_demo`

```
seed_demo [--reset] [--yes]
```

| Situation | Behaviour | Exit |
|---|---|---|
| `DEMO_MODE` not `True` | Prints "Demo mode is off; refusing to seed." and changes nothing | 1 |
| `DEMO_CASHIER_PASSWORD` or `DEMO_MANAGER_PASSWORD` missing | Prints which variable is missing and changes nothing | 1 |
| Already seeded, no `--reset` | Prints "Demo data already present; nothing to do." | 0 |
| Empty database (or not seeded) | Creates groups, users and the dataset in one transaction, then prints counts | 0 |
| Any error while seeding | Rolls back the whole transaction and prints the error | 1 |
| `--reset` without `--yes` | Asks for `reset` to be typed. Any other answer aborts with nothing changed. | 0 or 1 |
| `--reset --yes` | Deletes the demo business data (data-model.md), reseeds and prints counts | 0 |

- **Idempotency**: running it twice leaves every table's row count unchanged (SC-005).
- **Passwords**: demo user passwords are re-set from the environment on every run, so changing the variable and redeploying rotates them. Passwords are never printed.

## Container entrypoint (`backend/docker-entrypoint.sh`)

```
python manage.py migrate --noinput        # failure → exit, deploy fails, previous version stays live
python manage.py seed_demo                # only when DEMO_MODE=True; no-op once seeded
exec gunicorn config.wsgi --bind 0.0.0.0:$PORT --workers 1 --threads 4 --worker-class gthread
```
