"""Environment parsing helpers used by ``config.settings`` (spec 011, research R3–R5, R8)."""

from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase

from config.env import build_hosts, feedback_url_from_env, parse_database_url
from config.settings import _is_hashed_asset, _no_cache_index


class ParseDatabaseUrlTests(SimpleTestCase):
    def test_postgres_url_maps_to_django_settings(self):
        config = parse_database_url(
            "postgres://ace:p%40ss%2Fw@db.internal:6543/ace_rally"
        )
        self.assertEqual(
            config,
            {
                "ENGINE": "django.db.backends.postgresql",
                "NAME": "ace_rally",
                "USER": "ace",
                "PASSWORD": "p@ss/w",
                "HOST": "db.internal",
                "PORT": "6543",
            },
        )

    def test_postgresql_scheme_and_missing_port(self):
        config = parse_database_url("postgresql://ace:pw@db/ace_rally")
        self.assertEqual(config["HOST"], "db")
        self.assertEqual(config["PORT"], "")

    def test_query_parameters_become_options(self):
        config = parse_database_url(
            "postgres://u:p@db.example.com/ace?sslmode=require&connect_timeout=10"
        )
        self.assertEqual(
            config["OPTIONS"], {"sslmode": "require", "connect_timeout": "10"}
        )

    def test_no_query_means_no_options(self):
        self.assertNotIn("OPTIONS", parse_database_url("postgres://u:p@h/db"))

    def test_unsupported_scheme_is_rejected(self):
        with self.assertRaises(ImproperlyConfigured):
            parse_database_url("mysql://u:p@h/db")

    def test_missing_database_name_is_rejected(self):
        with self.assertRaises(ImproperlyConfigured):
            parse_database_url("postgres://u:p@h:5432/")


class BuildHostsTests(SimpleTestCase):
    def test_render_hostname_is_appended(self):
        hosts, origins = build_hosts(
            "localhost", "https://pos.example", "ace-rally-demo.onrender.com"
        )
        self.assertEqual(hosts, ["localhost", "ace-rally-demo.onrender.com"])
        self.assertEqual(
            origins, ["https://pos.example", "https://ace-rally-demo.onrender.com"]
        )

    def test_without_render_hostname(self):
        hosts, origins = build_hosts("a, b ,", "", None)
        self.assertEqual(hosts, ["a", "b"])
        self.assertEqual(origins, [])

    def test_render_hostname_not_duplicated(self):
        hosts, origins = build_hosts(
            "x.onrender.com", "https://x.onrender.com", "x.onrender.com"
        )
        self.assertEqual(hosts, ["x.onrender.com"])
        self.assertEqual(origins, ["https://x.onrender.com"])


class FeedbackUrlTests(SimpleTestCase):
    def test_https_url_is_kept(self):
        self.assertEqual(
            feedback_url_from_env("https://forms.gle/abc"), "https://forms.gle/abc"
        )

    def test_empty_or_unset_is_none(self):
        self.assertIsNone(feedback_url_from_env(""))
        self.assertIsNone(feedback_url_from_env(None))
        self.assertIsNone(feedback_url_from_env("   "))

    def test_non_https_values_are_rejected(self):
        for value in (
            "http://forms.gle/abc",
            "javascript:alert(1)",
            "forms.gle/abc",
            "https://",
        ):
            with self.subTest(value=value), self.assertLogs("config.env", "WARNING"):
                self.assertIsNone(feedback_url_from_env(value))


class StaticCachingTests(SimpleTestCase):
    def test_hashed_files_are_immutable(self):
        for url in (
            "/assets/index-CIQFZxVE.js",
            "/assets/Banner-CC-2FFPY.js",
            "/static/admin/css/base.0123456789ab.css",
        ):
            with self.subTest(url=url):
                self.assertTrue(_is_hashed_asset(None, url))

    def test_unhashed_files_are_not_immutable(self):
        for url in (
            "/apple-touch-icon.png",
            "/static/admin/img/icon-viewlink.svg",
            "/static/admin/img/tooltag-arrowright.svg",
            "/index.html",
            "/favicon.svg",
        ):
            with self.subTest(url=url):
                self.assertFalse(_is_hashed_asset(None, url))

    def test_index_html_is_never_cached(self):
        headers = {"Cache-Control": "max-age=60, public"}
        _no_cache_index(headers, "/x/index.html", "/index.html")
        self.assertIn("no-cache", headers["Cache-Control"])

        other = {"Cache-Control": "max-age=60, public"}
        _no_cache_index(other, "/x/favicon.svg", "/favicon.svg")
        self.assertEqual(other["Cache-Control"], "max-age=60, public")
