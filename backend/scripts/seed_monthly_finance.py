"""Sinh dữ liệu tài chính theo tháng (12 tháng, 2025-08 -> 2026-07) cho tab
Financial Overview — mô phỏng Shopee Escrow/Payment API (get_escrow_detail),
khác hẳn Order API. Tháng cuối (2026-07) là tháng hiện tại, dùng lại đúng số
doanh thu đơn COMPLETED thật đã tính trong dashboard_data.json (14 ngày đầu
tháng) để 2 tab không lệch nhau, chỉ suy ra phần phí sàn theo cùng tỷ lệ.

Chạy: cd backend && python -m scripts.seed_monthly_finance (chạy sau seed_demo_data.py)
"""

import json
import random
from datetime import date
from pathlib import Path

from app.database import SessionLocal, engine
from app.models import Base, MonthlyFinanceSummary

random.seed(20250801)

SHOP_ID = 482612368
FEE_RATES = {
    "commission_fee": 0.050,
    "seller_transaction_fee": 0.021,
    "service_fee": 0.011,
    "other_fee": 0.003,
}

MONTHS = [
    (2025, 8), (2025, 9), (2025, 10), (2025, 11), (2025, 12),
    (2026, 1), (2026, 2), (2026, 3), (2026, 4), (2026, 5), (2026, 6), (2026, 7),
]
SALE_MONTHS = {(2025, 11): 1.55, (2025, 12): 1.35, (2026, 6): 1.15}  # 11.11, 12.12, 6.6

DASHBOARD_JSON = Path(__file__).resolve().parent.parent / "dashboard_data.json"


def gross_for_month(index: int, year: int, month: int, base: float) -> float:
    growth = base * (1.028 ** index)  # tăng trưởng ~2.8%/tháng
    multiplier = SALE_MONTHS.get((year, month), 1.0)
    noise = random.uniform(0.93, 1.07)
    return round(growth * multiplier * noise, -3)


def build_row(shop_id: int, year: int, month: int, gross_revenue: float, is_partial: bool) -> MonthlyFinanceSummary:
    completed_ratio = random.uniform(0.86, 0.93)
    completed_order_revenue = round(gross_revenue * completed_ratio, -3)

    commission_fee = round(gross_revenue * FEE_RATES["commission_fee"] * random.uniform(0.95, 1.05), -3)
    seller_transaction_fee = round(gross_revenue * FEE_RATES["seller_transaction_fee"] * random.uniform(0.95, 1.05), -3)
    service_fee = round(gross_revenue * FEE_RATES["service_fee"] * random.uniform(0.9, 1.1), -3)
    other_fee = round(gross_revenue * FEE_RATES["other_fee"] * random.uniform(0.8, 1.3), -3)

    shopee_voucher = round(gross_revenue * random.uniform(0.006, 0.014), -3)
    shipping_fee_discount_from_3pl = round(gross_revenue * random.uniform(0.004, 0.010), -3)
    refund_amount = -round(gross_revenue * random.uniform(0.008, 0.022), -3)
    final_return_to_seller_shipping_fee = round(gross_revenue * random.uniform(0.002, 0.006), -3)

    total_fees = commission_fee + seller_transaction_fee + service_fee + other_fee
    net_received = round(
        completed_order_revenue - total_fees + shipping_fee_discount_from_3pl - shopee_voucher
        + refund_amount - final_return_to_seller_shipping_fee,
        -3,
    )

    estimated_amount = round(gross_revenue * (0.06 if is_partial else 0.015) * random.uniform(0.8, 1.2), -3)

    return MonthlyFinanceSummary(
        shop_id=shop_id,
        month=date(year, month, 1),
        is_partial_month=is_partial,
        gross_revenue=gross_revenue,
        completed_order_revenue=completed_order_revenue,
        net_received=net_received,
        estimated_amount=estimated_amount,
        commission_fee=commission_fee,
        seller_transaction_fee=seller_transaction_fee,
        service_fee=service_fee,
        other_fee=other_fee,
        shopee_voucher=shopee_voucher,
        shipping_fee_discount_from_3pl=shipping_fee_discount_from_3pl,
        refund_amount=refund_amount,
        final_return_to_seller_shipping_fee=final_return_to_seller_shipping_fee,
    )


def seed():
    Base.metadata.create_all(engine)  # chỉ tạo bảng mới, không drop bảng operational đã seed
    session = SessionLocal()
    session.query(MonthlyFinanceSummary).filter(MonthlyFinanceSummary.shop_id == SHOP_ID).delete()

    base_gross = 340_000_000.0  # doanh thu gộp tháng đầu tiên (8/2025), quy mô shop nhỏ-vừa

    real_july_completed_revenue = None
    if DASHBOARD_JSON.exists():
        data = json.loads(DASHBOARD_JSON.read_text(encoding="utf-8"))
        real_july_completed_revenue = data.get("month", {}).get("revenueTotal")

    for i, (year, month) in enumerate(MONTHS):
        is_current = (year, month) == (2026, 7)
        gross_revenue = gross_for_month(i, year, month, base_gross)

        row = build_row(SHOP_ID, year, month, gross_revenue, is_partial=is_current)

        if is_current and real_july_completed_revenue:
            # Khớp lại với số liệu 14 ngày đầu tháng đã tính thật ở tab Overview Shop —
            # tháng chưa hết nên completed_order_revenue = đúng số thật đó, không suy ngược từ gross.
            row.completed_order_revenue = round(real_july_completed_revenue, -3)
            row.gross_revenue = round(real_july_completed_revenue / random.uniform(0.86, 0.93), -3)
            total_fees = row.commission_fee + row.seller_transaction_fee + row.service_fee + row.other_fee
            row.net_received = round(
                row.completed_order_revenue - total_fees + row.shipping_fee_discount_from_3pl
                - row.shopee_voucher + row.refund_amount - row.final_return_to_seller_shipping_fee,
                -3,
            )

        session.add(row)
        print(f"{year}-{month:02d}: gross={row.gross_revenue:,.0f} net={row.net_received:,.0f} partial={is_current}")

    session.commit()
    session.close()
    print("\nDone seeding monthly_finance_summary.")


if __name__ == "__main__":
    seed()
