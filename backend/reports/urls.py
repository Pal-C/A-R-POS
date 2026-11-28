from django.urls import path

from reports.views import AnalyticsReportView

urlpatterns = [
    path("analytics/", AnalyticsReportView.as_view(), name="analytics-report"),
]
