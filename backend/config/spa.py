"""Views that let one Django service host the built single-page app.

See specs/011-render-demo-deploy/contracts/http-routing.md.
"""

from django.conf import settings
from django.http import (
    Http404,
    HttpResponse,
    HttpResponsePermanentRedirect,
    JsonResponse,
)
from django.urls import Resolver404, resolve
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_safe


def healthz(request):
    """Liveness probe for the hosting platform. Touches no database."""
    return HttpResponse("ok", content_type="text/plain")


def _slashed_path_exists(request):
    """True when the path plus a trailing slash resolves to a real API view."""
    if not settings.APPEND_SLASH or request.path_info.endswith("/"):
        return False
    try:
        match = resolve(request.path_info + "/")
    except Resolver404:
        return False
    return match.func is not api_not_found


def api_not_found(request, *args, **kwargs):
    """JSON 404 for unknown ``/api/`` paths so they never fall back to the SPA.

    Keeps Django's APPEND_SLASH behaviour: a safe request for ``/api/sales``
    is redirected to ``/api/sales/`` when that exists, because this
    catch-all otherwise resolves first and CommonMiddleware never redirects.
    """
    if request.method in ("GET", "HEAD") and _slashed_path_exists(request):
        return HttpResponsePermanentRedirect(
            request.get_full_path(force_append_slash=True)
        )
    return JsonResponse({"detail": "Not found."}, status=404)


@require_safe
@never_cache
def spa_index(request, *args, **kwargs):
    """Serves ``index.html`` for client-side routes; the SPA router takes over."""
    index = settings.FRONTEND_DIST / "index.html"
    if not index.is_file():
        raise Http404("Frontend build not found.")
    return HttpResponse(index.read_bytes(), content_type="text/html; charset=utf-8")
