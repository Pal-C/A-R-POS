from django.apps import AppConfig


class DemoConfig(AppConfig):
    """Demo-environment tooling (the ``seed_demo`` command). Holds no models."""

    name = "demo"
