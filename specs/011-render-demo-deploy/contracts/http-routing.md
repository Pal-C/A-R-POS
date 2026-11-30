# Contract: HTTP routing on the single origin

Everything is served by one web service at `https://<service>.onrender.com`.

| Path | Served by | Auth | Notes |
|---|---|---|---|
| `/api/**` | Django REST views (unchanged) | existing | Same-origin; session + CSRF cookies |
| `/admin/**` | Django admin (unchanged) | staff | Demo users are not staff |
| `/static/**` | WhiteNoise (`collectstatic` output) | none | Admin assets; long cache headers |
| `/assets/**` | WhiteNoise (Vite build output) | none | Hashed file names; immutable cache |
| `/favicon.svg` and other files in Vite's `public/` | WhiteNoise | none | |
| `/healthz` **(new)** | Plain Django view → `200 ok` | none | Render health check. Exempt from the SSL redirect. No database query, so a sleeping database never blocks it. |
| any other `GET` path, e.g. `/sales/12` | SPA fallback view → `frontend/dist/index.html` | none | `Cache-Control: no-cache`. The React router then renders the page or its own Not Found page. |
| non-GET request to an unknown non-API path | 404/405 | – | The fallback only answers GET/HEAD |

**Rule**: unknown paths under `/api/` MUST return a JSON 404 and MUST NOT fall back to `index.html`.

## `GET /api/auth/me/`: one field added

The existing response gains one new key:

```json
{
  "...existing fields...": "...",
  "feedback_url": "https://forms.gle/xxxx"   // or null when FEEDBACK_FORM_URL is unset or not https
}
```

- Existing clients ignore the unknown key, so this is backward compatible.
- The frontend type `CurrentUser` gains `feedback_url: string | null`.
