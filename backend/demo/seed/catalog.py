"""Demo products (data-model.md, Demo dataset: Product)."""

from decimal import Decimal

from catalog.models import Product
from catalog.services import create_product

MARKER_SKU = "DEMO-RKT-001"
LOW_STOCK_SKU = "DEMO-ACC-004"
OUT_OF_STOCK_SKU = "DEMO-APP-004"

C = Product.Category

# (sku, name, category, brand, selling price, cost, starting stock, threshold)
# fmt: off
PRODUCTS = (
    (MARKER_SKU, "Astrox 88D Pro", C.RACKET, "Yonex", 9800, 7200, 8, 2),
    ("DEMO-RKT-002", "Nanoflare 700", C.RACKET, "Yonex", 8500, 6100, 8, 2),
    ("DEMO-RKT-003", "Thruster Ryuga II", C.RACKET, "Victor", 7900, 5600, 8, 2),
    ("DEMO-RKT-004", "Axforce 80", C.RACKET, "Li-Ning", 7200, 5100, 8, 2),
    ("DEMO-RKT-005", "Arcsaber 7 Play", C.RACKET, "Yonex", 3400, 2300, 10, 3),
    ("DEMO-SPE-001", "Aerosensa 30 Shuttlecocks (12)", C.SPORTS_EQUIPMENT, "Yonex", 1450, 1050, 60, 10),
    ("DEMO-SPE-002", "Master Ace Shuttlecocks (12)", C.SPORTS_EQUIPMENT, "Victor", 1250, 900, 60, 10),
    ("DEMO-SPE-003", "BG65 String Reel 200m", C.SPORTS_EQUIPMENT, "Yonex", 6200, 4700, 6, 2),
    ("DEMO-SPE-004", "Mavis 350 Nylon Shuttles (6)", C.SPORTS_EQUIPMENT, "Yonex", 650, 420, 40, 8),
    ("DEMO-SPE-005", "Badminton Net Pro", C.SPORTS_EQUIPMENT, "Li-Ning", 2300, 1500, 8, 2),
    ("DEMO-ACC-001", "Super Grap Overgrip (3)", C.ACCESSORIES, "Yonex", 380, 230, 60, 10),
    ("DEMO-ACC-002", "BG80 String Set", C.ACCESSORIES, "Yonex", 650, 410, 60, 10),
    ("DEMO-ACC-003", "Exbolt 63 String Set", C.ACCESSORIES, "Yonex", 750, 480, 50, 10),
    (LOW_STOCK_SKU, "Towel Grip", C.ACCESSORIES, "Victor", 220, 120, 3, 5),
    ("DEMO-ACC-005", "Racket Bag 6-in-1", C.ACCESSORIES, "Yonex", 3900, 2600, 10, 2),
    ("DEMO-APP-001", "Tournament Shirt", C.APPAREL, "Yonex", 1450, 850, 30, 5),
    ("DEMO-APP-002", "Court Shorts", C.APPAREL, "Victor", 1150, 650, 30, 5),
    ("DEMO-APP-003", "Sports Socks (3 pairs)", C.APPAREL, "Li-Ning", 450, 240, 40, 8),
    (OUT_OF_STOCK_SKU, "Power Cushion 65Z3 Shoes", C.APPAREL, "Yonex", 6900, 4900, 0, 2),
    ("DEMO-APP-005", "Wristband Pair", C.APPAREL, "Yonex", 250, 120, 40, 8),
    ("DEMO-OTH-001", "Racket Stencil Ink", C.OTHER, "Yonex", 350, 180, 20, 4),
    ("DEMO-OTH-002", "Shuttle Tube Holder", C.OTHER, "Ace&Rally", 300, 150, 20, 4),
    ("DEMO-OTH-003", "Water Bottle 750ml", C.OTHER, "Ace&Rally", 450, 220, 25, 5),
    ("DEMO-OTH-004", "Gift Voucher Sleeve", C.OTHER, "Ace&Rally", 50, 10, 50, 10),
)
# fmt: on

# Products kept out of the random sales so their stock state stays as set.
RESERVED_SKUS = {LOW_STOCK_SKU, OUT_OF_STOCK_SKU}


def seed_products(user):
    """Creates the demo catalog through ``create_product``.

    Side effects: one Product, one CREATED event and (when starting stock > 0)
    one RESTOCK movement per row. ``user`` needs ``catalog.view_product_cost``.
    Returns the products keyed by SKU.
    """
    products = {}
    for sku, name, category, brand, price, cost, stock, threshold in PRODUCTS:
        products[sku] = create_product(
            user=user,
            data={
                "sku": sku,
                "name": name,
                "category": category,
                "brand": brand,
                "selling_price": Decimal(price),
                "cost_price": Decimal(cost),
                "low_stock_threshold": threshold,
                "supplier": "Demo Supplier Co.",
            },
            initial_stock=stock,
        )
    return products
