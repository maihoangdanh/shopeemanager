"""Sinh dữ liệu mẫu ngẫu nhiên (có seed cố định) cho shop Trioderma, 14 ngày
từ 2026-07-01 đến 2026-07-14, phủ đủ 7 bảng — dùng để dựng UI trước khi có
credential Shopee thật. Chạy: python -m scripts.seed_demo_data (từ thư mục backend/)
"""

import random
from datetime import date, datetime, timedelta

from app.database import DB_PATH, SessionLocal, engine
from app.models import (
    AdsPerformance,
    Base,
    Order,
    OrderItem,
    Product,
    ShopeeShop,
    ShopPerformanceSnapshot,
    ShopTrafficDaily,
)

random.seed(20260701)

SHOP_ID = 482612368
START_DATE = date(2026, 7, 1)
NUM_DAYS = 14
FLASH_SALE_DATE = date(2026, 7, 13)

PRODUCTS = [
    # item_id, name, category, price, stock, popularity_weight
    (900001, "Serum Trị Mụn Niacinamide 10%", "Chăm sóc da mụn", 285000, 240, 30),
    (900002, "Kem Chống Nắng Nâng Tone SPF50+", "Chống nắng", 195000, 310, 26),
    (900003, "Sữa Rửa Mặt Sạch Sâu Kiềm Dầu", "Làm sạch da", 145000, 180, 18),
    (900004, "Toner Cân Bằng Da Không Cồn", "Dưỡng da", 165000, 150, 12),
    (900005, "Kem Dưỡng Ẩm Phục Hồi Da", "Dưỡng da", 220000, 95, 9),
    (900006, "Serum Vitamin C Sáng Da", "Sáng da", 310000, 60, 4),
    (900007, "Mặt Nạ Đất Sét Thải Độc", "Làm sạch da", 89000, 40, 1),
    (900008, "Xịt Khoáng Cấp Ẩm", "Dưỡng da", 75000, 8, 0.3),  # tồn kho thấp, gần như dead stock
]

CAMPAIGNS = [
    ("cmp_001", "Search Ads · Serum Trị Mụn", 3200, 8500, 1.5, 4.0, 6.0, 9.5),
    ("cmp_002", "Discovery Ads · Kem Chống Nắng", 4500, 11000, 1.2, 3.2, 5.0, 8.0),
    ("cmp_003", "Shop Ads · Bộ Dưỡng Da Mới", 1800, 5200, 0.8, 2.2, 2.0, 4.2),
]

RETURN_REASONS = ["Sản phẩm lỗi", "Không đúng mô tả", "Đổi ý", "Giao thiếu hàng"]
PAYMENT_METHODS = ["Shopee_Wallet", "COD", "Credit_Card", "Bank_Transfer"]

BUYER_POOL = [f"BUYER{n:04d}" for n in range(1, 201)]
RETURNING_BUYER_POOL = BUYER_POOL[:60]  # 60 buyer hay quay lại, còn lại là khách mới/vãng lai


def weighted_product():
    weights = [p[5] for p in PRODUCTS]
    return random.choices(PRODUCTS, weights=weights, k=1)[0]


def weighted_products_without_replacement(k: int) -> list:
    pool = list(PRODUCTS)
    chosen = []
    for _ in range(min(k, len(pool))):
        weights = [p[5] for p in pool]
        picked = random.choices(pool, weights=weights, k=1)[0]
        chosen.append(picked)
        pool.remove(picked)
    return chosen


def pick_buyer():
    if random.random() < 0.35:
        return random.choice(RETURNING_BUYER_POOL)
    return random.choice(BUYER_POOL)


def build_order(order_index: int, day: date, is_flash_sale: bool) -> tuple[Order, list[OrderItem]]:
    order_sn = f"TD{day.strftime('%y%m%d')}{order_index:04d}"
    create_time = datetime.combine(day, datetime.min.time()) + timedelta(
        hours=random.uniform(7, 23), minutes=random.uniform(0, 59)
    )

    days_since_order = (START_DATE + timedelta(days=NUM_DAYS - 1) - day).days
    if days_since_order >= 1:
        status_roll = random.random()
        if status_roll < 0.80:
            order_status = "COMPLETED"
        elif status_roll < 0.90:
            order_status = "CANCELLED"
        elif status_roll < 0.95:
            order_status = "IN_CANCEL"
        else:
            order_status = "SHIPPED"
    else:
        status_roll = random.random()
        if status_roll < 0.35:
            order_status = "COMPLETED"
        elif status_roll < 0.55:
            order_status = "SHIPPED"
        elif status_roll < 0.80:
            order_status = "READY_TO_SHIP"
        elif status_roll < 0.92:
            order_status = "UNPAID"
        else:
            order_status = "CANCELLED"

    ship_by_date = create_time + timedelta(days=2)
    actual_ship_time = None
    if order_status in ("SHIPPED", "COMPLETED"):
        actual_ship_time = create_time + timedelta(days=random.uniform(0.5, 3.2))

    is_returned = False
    return_reason = None
    if order_status == "COMPLETED" and random.random() < 0.045:
        is_returned = True
        return_reason = random.choice(RETURN_REASONS)

    num_items = random.choices([1, 2, 3], weights=[55, 32, 13], k=1)[0]
    chosen_products = weighted_products_without_replacement(num_items)

    order_items: list[OrderItem] = []
    total_amount = 0.0
    for item_id, item_name, _category, price, _stock, _weight in chosen_products:
        quantity = random.choices([1, 2, 3], weights=[70, 22, 8], k=1)[0]
        discounted_price = round(price * random.uniform(0.88, 1.0), -2)
        total_amount += quantity * discounted_price
        order_items.append(
            OrderItem(
                order_sn=order_sn,
                item_id=item_id,
                item_name=item_name,
                model_quantity_purchased=quantity,
                model_discounted_price=discounted_price,
            )
        )

    if is_flash_sale:
        # ngày flash sale: đơn nhiều hơn hẳn (xử lý ở tầng gọi hàm này qua orders_per_day),
        # từng đơn cũng có xu hướng nhiều item hơn — nhân thêm 1 item ngẫu nhiên
        if random.random() < 0.4:
            item_id, item_name, _c, price, _s, _w = weighted_product()
            quantity = random.choices([1, 2], weights=[70, 30], k=1)[0]
            discounted_price = round(price * random.uniform(0.85, 0.95), -2)  # giảm sâu hơn ngày thường
            total_amount += quantity * discounted_price
            order_items.append(
                OrderItem(
                    order_sn=order_sn,
                    item_id=item_id,
                    item_name=item_name,
                    model_quantity_purchased=quantity,
                    model_discounted_price=discounted_price,
                )
            )

    order = Order(
        order_sn=order_sn,
        shop_id=SHOP_ID,
        buyer_id=pick_buyer(),
        order_status=order_status,
        total_amount=total_amount,
        currency="VND",
        create_time=create_time,
        update_time=create_time + timedelta(hours=random.uniform(0, 5)),
        ship_by_date=ship_by_date,
        actual_ship_time=actual_ship_time,
        is_returned=is_returned,
        return_reason=return_reason,
        payment_method=random.choices(PAYMENT_METHODS, weights=[45, 20, 20, 15], k=1)[0],
        synced_at=datetime.utcnow(),
    )
    return order, order_items


def seed():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    session = SessionLocal()

    session.add(
        ShopeeShop(
            shop_id=SHOP_ID,
            shop_name="Trioderma Official",
            access_token="demo_access_token",
            refresh_token="demo_refresh_token",
            access_token_expires_at=datetime.utcnow() + timedelta(hours=4),
            refresh_token_expires_at=datetime.utcnow() + timedelta(days=30),
            last_synced_at=datetime.utcnow(),
        )
    )

    for item_id, item_name, category, price, stock, _weight in PRODUCTS:
        session.add(
            Product(
                item_id=item_id,
                shop_id=SHOP_ID,
                item_name=item_name,
                item_status="NORMAL",
                current_price=price,
                total_available_stock=stock,
                category=category,
                synced_at=datetime.utcnow(),
            )
        )

    followers_total = 22050
    rating_count = 5620

    for day_offset in range(NUM_DAYS):
        day = START_DATE + timedelta(days=day_offset)
        is_flash_sale = day == FLASH_SALE_DATE

        base_orders = random.randint(34, 56)
        orders_today = int(base_orders * 2.7) if is_flash_sale else base_orders

        day_order_count = 0
        for i in range(orders_today):
            order, items = build_order(i, day, is_flash_sale)
            session.add(order)
            session.add_all(items)
            day_order_count += 1

        for campaign_id, campaign_name, base_impr, max_impr, ctr_min, ctr_max, roas_min, roas_max in CAMPAIGNS:
            impression = random.randint(base_impr, max_impr)
            if is_flash_sale:
                impression = int(impression * 1.8)
            ctr = random.uniform(ctr_min, ctr_max) / 100
            click = max(1, int(impression * ctr))
            cpc = random.uniform(1800, 5500)
            expense = round(click * cpc, -2)
            roas = random.uniform(roas_min, roas_max)
            gmv = round(expense * roas, -2)
            session.add(
                AdsPerformance(
                    shop_id=SHOP_ID,
                    campaign_id=campaign_id,
                    campaign_name=campaign_name,
                    date=day,
                    impression=impression,
                    click=click,
                    expense=expense,
                    gmv=gmv,
                    synced_at=datetime.utcnow(),
                )
            )

        new_reviews = random.randint(6, 24)
        rating_count += new_reviews
        followers_new = random.randint(15, 55)
        followers_total += followers_new

        session.add(
            ShopPerformanceSnapshot(
                shop_id=SHOP_ID,
                snapshot_date=day,
                rating=round(random.uniform(4.85, 4.93), 2),
                rating_count=rating_count,
                new_reviews_count=new_reviews,
                negative_review_rate=round(random.uniform(0.02, 0.08), 3),
                penalty_points=random.choices([0, 1, 2, 3], weights=[55, 25, 15, 5], k=1)[0],
                late_shipment_rate=round(random.uniform(0.01, 0.06), 3),
                cancellation_rate=round(random.uniform(0.02, 0.05), 3),
                chat_response_rate=round(random.uniform(0.92, 0.99), 3),
                avg_chat_response_minutes=round(random.uniform(5, 25), 1),
                synced_at=datetime.utcnow(),
            )
        )

        shop_visits = random.randint(1400, 3200)
        if is_flash_sale:
            shop_visits = int(shop_visits * 2.4)

        session.add(
            ShopTrafficDaily(
                shop_id=SHOP_ID,
                date=day,
                shop_visits=shop_visits,
                product_views=int(shop_visits * random.uniform(2.6, 3.8)),
                followers_total=followers_total,
                followers_new=followers_new,
                synced_at=datetime.utcnow(),
            )
        )

        print(f"{day.isoformat()}: {day_order_count} orders{' (flash sale)' if is_flash_sale else ''}")

    session.commit()
    session.close()
    print(f"\nDone. DB created at: {DB_PATH}")


if __name__ == "__main__":
    seed()
