"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import include, path, re_path

from config.spa import api_not_found, healthz, spa_index

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include("catalog.urls")),
    path('api/inventory/', include("inventory.urls")),
    path('api/sales/', include("sales.urls")),
    path("api/customers/", include("customers.urls")),
    path("api/stringing/", include("stringing.urls")),
    path("api/preorders/", include("preorders.urls")),
    path("api/reports/", include("reports.urls")),
    path("api/auth/", include("accounts.urls")),
    re_path(r"^api/", api_not_found),
    path("healthz", healthz, name="healthz"),
    # Must stay last: every other GET path is a client-side route.
    re_path(r"^(?!(?:api|admin|static)(?:/|$)).*$", spa_index, name="spa-index"),
]
