# Contract: `render.yaml` (Blueprint)

This describes the shape of the file. Exact keys are checked against the [Render Blueprint spec](https://render.com/docs/blueprint-spec) during implementation.

```yaml
databases:
  - name: ace-rally-demo-db
    plan: free
    databaseName: ace_rally
    user: ace_admin

services:
  - type: web
    name: ace-rally-demo
    runtime: docker
    plan: free
    dockerfilePath: ./Dockerfile
    dockerContext: .
    healthCheckPath: /healthz
    autoDeploy: true            # deploys on push to the connected branch
    envVars:
      - key: DATABASE_URL
        fromDatabase: { name: ace-rally-demo-db, property: connectionString }
      - key: DJANGO_SECRET_KEY
        generateValue: true
      - { key: DJANGO_DEBUG, value: "False" }
      - { key: DJANGO_SECURE_COOKIES, value: "True" }
      - { key: DJANGO_BEHIND_HTTPS_PROXY, value: "True" }
      - { key: DJANGO_NUM_PROXIES, value: "1" }
      - { key: DJANGO_SSL_REDIRECT, value: "True" }
      - { key: DJANGO_HSTS_SECONDS, value: "3600" }
      - { key: STORE_TIME_ZONE, value: "Asia/Manila" }
      - { key: DEMO_MODE, value: "True" }
      - { key: DEMO_CASHIER_PASSWORD, sync: false }   # entered in the dashboard at Blueprint creation
      - { key: DEMO_MANAGER_PASSWORD, sync: false }
      - { key: FEEDBACK_FORM_URL, sync: false }
```

**Moving to paid**: change `plan: free` to a paid plan on each resource. No other file changes are needed.
