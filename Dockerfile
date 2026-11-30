# Ace&Rally POS: one image serving the built SPA and the Django API (spec 011).

# ---- Stage 1: build the frontend -------------------------------------------
FROM node:24-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- Stage 2: Python runtime ------------------------------------------------
FROM python:3.15-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    FRONTEND_DIST_DIR=/app/frontend/dist \
    DJANGO_MANIFEST_STATIC=True

WORKDIR /app/backend
COPY backend/requirements.txt ./
RUN pip install -r requirements.txt

COPY backend/ ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist

# collectstatic needs settings to load but never connects to the database;
# these throwaway values exist only for this build step.
RUN DJANGO_SECRET_KEY=build-only DATABASE_URL=postgres://build:build@localhost/build \
    python manage.py collectstatic --noinput

RUN useradd --create-home --uid 10001 app && chown -R app /app
USER app

EXPOSE 8000
ENTRYPOINT ["/app/backend/docker-entrypoint.sh"]
