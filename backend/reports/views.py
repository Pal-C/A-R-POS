from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.serializers import can_view_cost
from reports.selectors import analytics_report
from reports.serializers import AnalyticsQuerySerializer, AnalyticsReportSerializer
from sales.views import run_service

# Figures derived from cost prices or recorded costs (spec FR-002).
COST_FIGURES = (("summary", "gross_profit"), ("stringing", "direct_cost"))


class AnalyticsReportView(APIView):
    """
    GET: the Reports & Analytics figures for a period (spec 009). Open to
    every signed-in staff member; gross profit and stringing direct costs
    are left out unless the user has ``catalog.view_product_cost``
    (FR-002). Read-only.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request):
        query = AnalyticsQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        report = run_service(analytics_report, **query.validated_data)
        data = AnalyticsReportSerializer(report).data
        if not can_view_cost(request):
            for section, field in COST_FIGURES:
                del data[section][field]
        return Response(data)
