"""Tính toán toàn bộ số liệu dashboard từ data.db bằng đúng hàm phân tích thật
trong app/analytics/ — không hardcode số tay. Xuất ra JSON để frontend dùng
tạm trong lúc chưa có FastAPI endpoint (Plan 3 chưa chạy).

Chạy: cd backend && python -m scripts.compute_dashboard_data
"""

import json
import sqlite3
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

from app.analytics.anomaly import detect_anomalies
from app.analytics.forecast import forecast_revenue
from app.analytics.granularity import aggregate_by_granularity
from app.analytics.kpi import compare_periods

DB_PATH = Path(__file__).resolve().parent.parent / "data.db"
OUT_PATH = Path(__file__).resolve().parent.parent / "dashboard_data.json"

TODAY = date(2026, 7, 14)
YESTERDAY = date(2026, 7, 13)
LAST_7 = [TODAY - timedelta(days=i) for i in range(7)]  # 2026-07-08..14
PREV_7 = [TODAY - timedelta(days=i) for i in range(7, 14)]  # 2026-07-01..07
MONTH_FORECAST_MIN_DAYS = 60  # quyết định sản phẩm — khác ngưỡng thống kê 14 ngày trong forecast_revenue()

LOW_STOCK_THRESHOLD = 20
DEAD_STOCK_UNITS_THRESHOLD = 10  # bán dưới mức này trong 14 ngày coi là bán chậm


def load_tables(con: sqlite3.Connection) -> dict[str, pd.DataFrame]:
    tables = [
        "orders", "order_items", "products", "ads_performance",
        "shop_performance_snapshots", "shop_traffic_daily", "monthly_finance_summary",
    ]
    return {t: pd.read_sql(f"SELECT * FROM {t}", con) for t in tables}


def money(n: float) -> str:
    if n >= 1_000_000:
        return f"₫{n / 1_000_000:.1f}tr" if n < 100_000_000 else f"₫{n / 1_000_000:.0f}tr"
    if n >= 1_000:
        return f"₫{n / 1_000:.0f}K"
    return f"₫{n:.0f}"


def pct(n: float | None, digits: int = 1) -> str:
    if n is None:
        return "N/A"
    return f"{n * 100:+.{digits}f}%"


def build_day_index(df: pd.DataFrame, date_col: str, value_col: str, start: date, end: date) -> list[dict]:
    """Trả list {date, value} liên tục từng ngày trong [start, end], điền 0 nếu thiếu ngày."""
    df = df.copy()
    df[date_col] = pd.to_datetime(df[date_col]).dt.date
    daily = df.groupby(date_col)[value_col].sum()
    result = []
    d = start
    while d <= end:
        result.append({"date": d.isoformat(), "value": float(daily.get(d, 0))})
        d += timedelta(days=1)
    return result


def main():
    con = sqlite3.connect(DB_PATH)
    t = load_tables(con)
    con.close()

    orders = t["orders"]
    orders["create_date"] = pd.to_datetime(orders["create_time"]).dt.date
    completed = orders[orders["order_status"] == "COMPLETED"].copy()

    # ---------- Revenue daily series (COMPLETED only) — nguồn cho anomaly + forecast ----------
    revenue_daily = build_day_index(completed, "create_date", "total_amount", date(2026, 7, 1), TODAY)

    # ---------- Daily Finance (tab Overview tài chính — "Tổng quan" chạy theo ngày thật) ----------
    # Suy ra từ doanh thu ngày thật (đơn COMPLETED), áp cùng tỷ lệ phí đã dùng cho monthly_finance_summary —
    # không phải data ngẫu nhiên riêng, để nhất quán với tab Overview Shop và với Hiệu suất kinh doanh.
    DAILY_FEE_RATES = {"fixed": 0.050, "payment": 0.021, "service": 0.011, "other": 0.003}
    DAILY_COMPLETION_RATIO = 0.895  # trung vị khoảng completed_ratio 0.86-0.93 dùng ở seed_monthly_finance.py
    daily_finance = []
    for point in revenue_daily:
        completed_rev = point["value"]
        gross_rev = completed_rev / DAILY_COMPLETION_RATIO if completed_rev else 0.0
        fee_fixed = gross_rev * DAILY_FEE_RATES["fixed"]
        fee_payment = gross_rev * DAILY_FEE_RATES["payment"]
        fee_service = gross_rev * DAILY_FEE_RATES["service"]
        fee_other = gross_rev * DAILY_FEE_RATES["other"]
        voucher = gross_rev * 0.010
        shipping_discount = gross_rev * 0.007
        refund_amount = -gross_rev * 0.015
        return_shipping_fee = gross_rev * 0.004
        net_received = (
            completed_rev - (fee_fixed + fee_payment + fee_service + fee_other)
            + shipping_discount - voucher + refund_amount - return_shipping_fee
        )
        daily_finance.append({
            "date": point["date"],
            "completedOrderRevenue": round(completed_rev),
            "grossRevenue": round(gross_rev),
            "netReceived": round(net_received),
            "estimatedAmount": round(gross_rev * 0.03),
            "feeFixed": round(fee_fixed),
            "feePayment": round(fee_payment),
            "feeService": round(fee_service),
            "feeOther": round(fee_other),
            "voucher": round(voucher),
            "shippingDiscount": round(shipping_discount),
            "refundAmount": round(refund_amount),
            "returnShippingFee": round(return_shipping_fee),
        })

    # ---------- Day view ----------
    today_completed = completed[completed["create_date"] == TODAY]
    yesterday_completed = completed[completed["create_date"] == YESTERDAY]
    today_all = orders[orders["create_date"] == TODAY]
    yesterday_all = orders[orders["create_date"] == YESTERDAY]

    day_revenue = compare_periods(today_completed, yesterday_completed, "total_amount")
    day_orders = compare_periods(
        pd.DataFrame({"n": [1] * len(today_completed)}),
        pd.DataFrame({"n": [1] * len(yesterday_completed)}),
        "n",
    )

    def cancel_rate(df: pd.DataFrame) -> float | None:
        if len(df) == 0:
            return None
        cancelled = df["order_status"].isin(["CANCELLED", "IN_CANCEL"]).sum()
        return cancelled / len(df)

    day_cancel_today = cancel_rate(today_all)
    day_cancel_yesterday = cancel_rate(yesterday_all)

    ads = t["ads_performance"]
    ads["date"] = pd.to_datetime(ads["date"]).dt.date

    def roas_for(df: pd.DataFrame) -> float | None:
        expense = df["expense"].sum()
        return round(df["gmv"].sum() / expense, 2) if expense else None

    day_roas_today = roas_for(ads[ads["date"] == TODAY])
    day_roas_yesterday = roas_for(ads[ads["date"] == YESTERDAY])

    # Anomaly — chỉ 14 ngày lịch sử nên dùng cửa sổ 7 ngày thay vì mặc định 14 (ghi rõ lý do trong UI)
    anomalies = detect_anomalies(revenue_daily, window=7, threshold_multiplier=2.0)
    anomaly_days = [a for a in anomalies if a["isAnomaly"]]

    # ---------- Week view (trailing 7 ngày, không phải ISO calendar week — tránh so lệch kỳ đủ/thiếu ngày) ----------
    week_completed = completed[completed["create_date"].isin(LAST_7)]
    prev_week_completed = completed[completed["create_date"].isin(PREV_7)]
    week_all = orders[orders["create_date"].isin(LAST_7)]
    prev_week_all = orders[orders["create_date"].isin(PREV_7)]

    week_revenue = compare_periods(week_completed, prev_week_completed, "total_amount")
    week_orders = compare_periods(
        pd.DataFrame({"n": [1] * len(week_completed)}),
        pd.DataFrame({"n": [1] * len(prev_week_completed)}),
        "n",
    )
    week_cancel_now = cancel_rate(week_all)
    week_cancel_prev = cancel_rate(prev_week_all)
    week_roas_now = roas_for(ads[ads["date"].isin(LAST_7)])
    week_roas_prev = roas_for(ads[ads["date"].isin(PREV_7)])

    forecast = forecast_revenue(revenue_daily, horizon_days=7)

    # ---------- Month view — chỉ có data tháng 7, không có tháng 6 để so sánh ----------
    month_completed = completed  # toàn bộ 14 ngày đều thuộc tháng 7
    month_revenue_total = float(month_completed["total_amount"].sum())
    month_forecast_available = len(revenue_daily) >= MONTH_FORECAST_MIN_DAYS

    # ---------- Chart buckets cho từng granularity ----------
    day_chart = aggregate_by_granularity(completed, "create_date", "day", sum_cols=["total_amount"])
    week_chart = aggregate_by_granularity(completed, "create_date", "week", sum_cols=["total_amount"])

    # ---------- Products ----------
    items = t["order_items"].merge(orders[["order_sn", "order_status"]], on="order_sn")
    completed_items = items[items["order_status"] == "COMPLETED"].copy()
    completed_items["line_revenue"] = completed_items["model_quantity_purchased"] * completed_items["model_discounted_price"]
    prod_agg = completed_items.groupby(["item_id", "item_name"]).agg(
        units=("model_quantity_purchased", "sum"), revenue=("line_revenue", "sum")
    ).reset_index().sort_values("revenue", ascending=False)

    products = t["products"]
    low_stock = products[products["total_available_stock"] < LOW_STOCK_THRESHOLD]
    sold_by_item = completed_items.groupby("item_id")["model_quantity_purchased"].sum()
    dead_stock = products[products["item_id"].apply(lambda i: sold_by_item.get(i, 0) < DEAD_STOCK_UNITS_THRESHOLD)]

    # ---------- Ads campaigns ----------
    ads_summary = ads.groupby(["campaign_id", "campaign_name"]).agg(
        impression=("impression", "sum"), click=("click", "sum"),
        expense=("expense", "sum"), gmv=("gmv", "sum"),
    ).reset_index()
    ads_summary["ctr"] = ads_summary["click"] / ads_summary["impression"]
    ads_summary["cpc"] = ads_summary["expense"] / ads_summary["click"]
    ads_summary["roas"] = ads_summary["gmv"] / ads_summary["expense"]

    # ---------- Shop health ----------
    perf = t["shop_performance_snapshots"].sort_values("snapshot_date")
    latest_perf = perf.iloc[-1]
    traffic = t["shop_traffic_daily"].sort_values("date")
    latest_traffic = traffic.iloc[-1]

    # ---------- Orders screen ----------
    status_counts = orders["order_status"].value_counts().to_dict()
    shipped_or_completed = orders[orders["actual_ship_time"].notna()].copy()
    shipped_or_completed["create_time"] = pd.to_datetime(shipped_or_completed["create_time"])
    shipped_or_completed["actual_ship_time"] = pd.to_datetime(shipped_or_completed["actual_ship_time"])
    shipped_or_completed["ship_by_date"] = pd.to_datetime(shipped_or_completed["ship_by_date"])
    processing_hours = (shipped_or_completed["actual_ship_time"] - shipped_or_completed["create_time"]).dt.total_seconds() / 3600
    on_time = (shipped_or_completed["actual_ship_time"] <= shipped_or_completed["ship_by_date"]).mean()
    return_rate = orders["is_returned"].mean()

    recent_orders = orders.sort_values("create_time", ascending=False).head(10)[
        ["order_sn", "buyer_id", "order_status", "total_amount", "create_time"]
    ]

    # ---------- Financial Overview (monthly, từ Escrow/Payment API) ----------
    # Chỉ xuất raw monthlySeries — mọi con số card/delta tính động ở frontend theo
    # khoảng ngày người dùng chọn (xem renderFinancial() trong dashboard), tránh
    # có 2 nguồn sự thật (Python tính "tháng mới nhất" cố định, JS lại tính theo range).
    finance = t["monthly_finance_summary"].sort_values("month")

    financial_overview = {
        "dailySeries": daily_finance,
        "monthlySeries": [
            {
                "month": str(r["month"]),
                "completedOrderRevenue": float(r["completed_order_revenue"]),
                "netReceived": float(r["net_received"]),
                "grossRevenue": float(r["gross_revenue"]),
                "estimatedAmount": float(r["estimated_amount"]),
                "feeRatio": round((r["commission_fee"] + r["seller_transaction_fee"] + r["service_fee"] + r["other_fee"]) / r["gross_revenue"], 4),
                "feeFixed": float(r["commission_fee"]),
                "feePayment": float(r["seller_transaction_fee"]),
                "feeService": float(r["service_fee"]),
                "feeOther": float(r["other_fee"]),
                "voucher": float(r["shopee_voucher"]),
                "shippingDiscount": float(r["shipping_fee_discount_from_3pl"]),
                "refundAmount": float(r["refund_amount"]),
                "returnShippingFee": float(r["final_return_to_seller_shipping_fee"]),
                "isPartial": bool(r["is_partial_month"]),
            }
            for _, r in finance.iterrows()
        ],
    }

    output = {
        "generatedFrom": "backend/data.db (seed 14 ngày 2026-07-01 -> 2026-07-14)",
        "financialOverview": financial_overview,
        "day": {
            "revenue": day_revenue, "orders": day_orders,
            "cancelRate": {"current": day_cancel_today, "previous": day_cancel_yesterday},
            "roas": {"current": day_roas_today, "previous": day_roas_yesterday},
            "anomalies": anomaly_days,
            "anomalyWindowNote": "Cửa sổ 7 ngày (không phải 14) vì lịch sử hiện chỉ có 14 ngày",
        },
        "week": {
            "revenue": week_revenue, "orders": week_orders,
            "cancelRate": {"current": week_cancel_now, "previous": week_cancel_prev},
            "roas": {"current": week_roas_now, "previous": week_roas_prev},
            "forecast": forecast,
        },
        "month": {
            "revenueTotal": month_revenue_total,
            "growthAvailable": False,
            "growthNote": "Chưa có dữ liệu tháng 6 để so sánh — mới seed từ 1/7",
            "forecastAvailable": month_forecast_available,
            "forecastNote": f"Cần >= {MONTH_FORECAST_MIN_DAYS} ngày lịch sử cho dự báo Tháng (hiện có {len(revenue_daily)} ngày)",
        },
        "revenueDailySeries": revenue_daily,
        "dayChart": day_chart.to_dict(orient="records"),
        "weekChart": week_chart.to_dict(orient="records"),
        "topProducts": prod_agg.head(8).to_dict(orient="records"),
        "lowStockProducts": low_stock[["item_name", "total_available_stock"]].to_dict(orient="records"),
        "deadStockProducts": dead_stock[["item_name", "total_available_stock"]].to_dict(orient="records"),
        "adsCampaigns": ads_summary.round(4).to_dict(orient="records"),
        "shopHealth": {
            "rating": float(latest_perf["rating"]),
            "ratingCount": int(latest_perf["rating_count"]),
            "penaltyPoints": int(latest_perf["penalty_points"]),
            "lateShipmentRate": float(latest_perf["late_shipment_rate"]),
            "cancellationRate": float(latest_perf["cancellation_rate"]),
            "chatResponseRate": float(latest_perf["chat_response_rate"]),
            "shopVisitsLatest": int(latest_traffic["shop_visits"]),
            "followersTotal": int(latest_traffic["followers_total"]),
        },
        "ordersScreen": {
            "statusCounts": status_counts,
            "avgProcessingHours": round(float(processing_hours.mean()), 1),
            "onTimeShipmentRate": round(float(on_time), 4),
            "returnRate": round(float(return_rate), 4),
            "recentOrders": [
                {**row, "create_time": str(row["create_time"])} for row in recent_orders.to_dict(orient="records")
            ],
        },
    }

    OUT_PATH.write_text(json.dumps(output, ensure_ascii=False, indent=2, default=str), encoding="utf-8")
    print(f"Wrote {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")
    print(f"Anomaly days detected: {len(anomaly_days)}")
    for a in anomaly_days:
        print(" -", a["date"], a["reason"])
    print(f"Day revenue growth: {day_revenue['growthRate']}")
    print(f"Week revenue growth: {week_revenue['growthRate']}")
    print(f"Forecast insufficientData: {forecast['insufficientData']}")
    print(f"Month forecast available: {month_forecast_available}")


if __name__ == "__main__":
    main()
