"""Single-origin routing (specs/011-render-demo-deploy/contracts/http-routing.md)."""

import tempfile
from pathlib import Path

from django.test import TestCase, override_settings

INDEX_HTML = "<!doctype html><title>Ace&Rally POS</title><div id=root></div>"


class SpaRoutingTests(TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dist = Path(tmp.name)
        (self.dist / "index.html").write_text(INDEX_HTML)
        override = override_settings(FRONTEND_DIST=self.dist)
        override.enable()
        self.addCleanup(override.disable)

    def test_healthz_is_ok_without_database_queries(self):
        with self.assertNumQueries(0):
            response = self.client.get("/healthz")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content, b"ok")

    def test_client_route_serves_index_without_caching(self):
        response = self.client.get("/sales/12")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.content.decode(), INDEX_HTML)
        self.assertEqual(response["Content-Type"], "text/html; charset=utf-8")
        self.assertIn("no-cache", response["Cache-Control"])

    def test_root_serves_index(self):
        self.assertEqual(self.client.get("/").status_code, 200)

    def test_head_is_allowed(self):
        self.assertEqual(self.client.head("/inventory").status_code, 200)

    def test_unknown_api_path_is_json_404(self):
        response = self.client.get("/api/does-not-exist/")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response["Content-Type"], "application/json")
        self.assertIn("detail", response.json())

    def test_api_path_without_slash_redirects_when_slashed_path_exists(self):
        response = self.client.get("/api/auth/me?x=1")

        self.assertEqual(response.status_code, 301)
        self.assertEqual(response["Location"], "/api/auth/me/?x=1")

    def test_unknown_api_path_without_slash_is_json_404(self):
        response = self.client.get("/api/does-not-exist")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response["Content-Type"], "application/json")

    def test_non_get_request_does_not_fall_back(self):
        response = self.client.post("/sales/12")

        self.assertIn(response.status_code, (404, 405))
        self.assertNotIn(b"root", response.content)

    def test_missing_index_is_404(self):
        (self.dist / "index.html").unlink()

        self.assertEqual(self.client.get("/sales/12").status_code, 404)

    @override_settings(SECURE_SSL_REDIRECT=True)
    def test_plain_http_redirects_to_https_except_healthz(self):
        response = self.client.get("/sales/12")
        self.assertEqual(response.status_code, 301)
        self.assertTrue(response["Location"].startswith("https://"))

        self.assertEqual(self.client.get("/healthz").status_code, 200)
