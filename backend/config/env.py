"""Pure helpers that turn environment variables into settings values.

Kept free of Django settings access so they can be unit-tested without
reloading ``config.settings`` (spec 011, research R3, R4, R8).
"""

import logging
from urllib.parse import parse_qsl, unquote, urlsplit

from django.core.exceptions import ImproperlyConfigured

logger = logging.getLogger(__name__)

_POSTGRES_SCHEMES = {"postgres", "postgresql"}


def parse_database_url(url):
    """Returns a Django ``DATABASES["default"]`` dict for a Postgres URL.

    Query parameters (for example ``?sslmode=require``) become libpq
    connection ``OPTIONS``. Raises ``ImproperlyConfigured`` for other schemes
    or a missing database name.
    """
    parts = urlsplit(url)
    if parts.scheme not in _POSTGRES_SCHEMES:
        raise ImproperlyConfigured(
            f"DATABASE_URL must be a postgres:// URL, got scheme {parts.scheme!r}."
        )
    name = unquote(parts.path.lstrip("/"))
    if not name:
        raise ImproperlyConfigured("DATABASE_URL has no database name.")
    config = {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": name,
        "USER": unquote(parts.username or ""),
        "PASSWORD": unquote(parts.password or ""),
        "HOST": parts.hostname or "",
        "PORT": str(parts.port) if parts.port else "",
    }
    options = dict(parse_qsl(parts.query))
    if options:
        config["OPTIONS"] = options
    return config


def _split(value):
    return [item.strip() for item in (value or "").split(",") if item.strip()]


def build_hosts(allowed_hosts, csrf_trusted_origins, render_hostname):
    """Returns ``(ALLOWED_HOSTS, CSRF_TRUSTED_ORIGINS)``.

    Render injects ``RENDER_EXTERNAL_HOSTNAME`` at runtime; when present it is
    added to both lists so the Blueprint needs no hand-filled URL.
    """
    hosts = _split(allowed_hosts)
    origins = _split(csrf_trusted_origins)
    if render_hostname:
        if render_hostname not in hosts:
            hosts.append(render_hostname)
        origin = f"https://{render_hostname}"
        if origin not in origins:
            origins.append(origin)
    return hosts, origins


def feedback_url_from_env(value):
    """Returns the feedback form URL if it is a usable https URL, else ``None``.

    Invalid non-empty values are logged and ignored, which hides the link.
    """
    value = (value or "").strip()
    if not value:
        return None
    parts = urlsplit(value)
    if parts.scheme != "https" or not parts.netloc:
        logger.warning("Ignoring FEEDBACK_FORM_URL: it must be an https:// URL.")
        return None
    return value


def env_flag(value, default=False):
    """Interprets an environment string as a boolean (1/true/yes)."""
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes")
