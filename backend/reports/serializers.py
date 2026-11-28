from rest_framework import serializers

from reports.selectors import Grouping

MONEY = {"max_digits": 14, "decimal_places": 2}


class AnalyticsQuerySerializer(serializers.Serializer):
    """Query parameters; period limits are checked by the selector (FR-007)."""

    date_from = serializers.DateField()
    date_to = serializers.DateField()
    grouping = serializers.ChoiceField(choices=Grouping.choices, default=Grouping.DAY)


class _SummarySerializer(serializers.Serializer):
    sales_revenue = serializers.DecimalField(**MONEY)
    completed_transactions = serializers.IntegerField()
    gross_profit = serializers.DecimalField(**MONEY)
    service_revenue = serializers.DecimalField(**MONEY)
    service_orders = serializers.IntegerField()


class _BucketSerializer(serializers.Serializer):
    start = serializers.DateField()
    amount = serializers.DecimalField(**MONEY)


class _TopProductSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    name = serializers.CharField()
    units_sold = serializers.IntegerField()
    revenue = serializers.DecimalField(**MONEY)


class _StringingSerializer(serializers.Serializer):
    orders = serializers.IntegerField()
    revenue = serializers.DecimalField(**MONEY)
    direct_cost = serializers.DecimalField(**MONEY)


class _RevenueMixSerializer(serializers.Serializer):
    product_sales = serializers.DecimalField(**MONEY)
    service_revenue = serializers.DecimalField(**MONEY)


class AnalyticsReportSerializer(serializers.Serializer):
    date_from = serializers.DateField()
    date_to = serializers.DateField()
    grouping = serializers.CharField()
    summary = _SummarySerializer()
    buckets = _BucketSerializer(many=True)
    top_products = _TopProductSerializer(many=True)
    stringing = _StringingSerializer()
    revenue_mix = _RevenueMixSerializer()
