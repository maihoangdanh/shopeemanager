from datetime import datetime

from sqlalchemy import Boolean, Column, Date, DateTime, Float, ForeignKey, Index, Integer, String
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()


class ShopeeShop(Base):
    __tablename__ = "shopee_shops"

    shop_id = Column(Integer, primary_key=True)
    shop_name = Column(String, nullable=False)
    access_token = Column(String, nullable=False)
    refresh_token = Column(String, nullable=False)
    access_token_expires_at = Column(DateTime, nullable=False)
    refresh_token_expires_at = Column(DateTime, nullable=False)
    last_synced_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Order(Base):
    __tablename__ = "orders"

    order_sn = Column(String, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shopee_shops.shop_id"), nullable=False)
    buyer_id = Column(String, nullable=False)
    order_status = Column(String, nullable=False)
    total_amount = Column(Float, nullable=False)
    currency = Column(String, nullable=False)
    create_time = Column(DateTime, nullable=False)
    update_time = Column(DateTime, nullable=False)
    ship_by_date = Column(DateTime, nullable=True)
    actual_ship_time = Column(DateTime, nullable=True)
    is_returned = Column(Boolean, default=False, nullable=False)
    return_reason = Column(String, nullable=True)
    payment_method = Column(String, nullable=True)
    synced_at = Column(DateTime, default=datetime.utcnow)

    items = relationship("OrderItem", back_populates="order")

    __table_args__ = (
        Index("ix_orders_shop_create_time", "shop_id", "create_time"),
        Index("ix_orders_status", "order_status"),
        Index("ix_orders_buyer", "buyer_id"),
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    order_sn = Column(String, ForeignKey("orders.order_sn"), nullable=False)
    item_id = Column(Integer, nullable=False)
    item_name = Column(String, nullable=False)
    model_quantity_purchased = Column(Integer, nullable=False)
    model_discounted_price = Column(Float, nullable=False)

    order = relationship("Order", back_populates="items")

    __table_args__ = (
        Index("ix_order_items_order_sn", "order_sn"),
        Index("ix_order_items_item_id", "item_id"),
    )


class Product(Base):
    __tablename__ = "products"

    item_id = Column(Integer, primary_key=True)
    shop_id = Column(Integer, ForeignKey("shopee_shops.shop_id"), nullable=False)
    item_name = Column(String, nullable=False)
    item_status = Column(String, nullable=False)
    current_price = Column(Float, nullable=False)
    total_available_stock = Column(Integer, nullable=False)
    category = Column(String, nullable=True)
    synced_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (Index("ix_products_shop_id", "shop_id"),)


class AdsPerformance(Base):
    __tablename__ = "ads_performance"

    id = Column(Integer, primary_key=True, autoincrement=True)
    shop_id = Column(Integer, ForeignKey("shopee_shops.shop_id"), nullable=False)
    campaign_id = Column(String, nullable=False)
    campaign_name = Column(String, nullable=False)
    date = Column(Date, nullable=False)
    impression = Column(Integer, nullable=False)
    click = Column(Integer, nullable=False)
    expense = Column(Float, nullable=False)
    gmv = Column(Float, nullable=False)
    synced_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        Index("ix_ads_shop_date", "shop_id", "date"),
        Index("ix_ads_campaign", "campaign_id"),
    )


class ShopPerformanceSnapshot(Base):
    __tablename__ = "shop_performance_snapshots"

    id = Column(Integer, primary_key=True, autoincrement=True)
    shop_id = Column(Integer, ForeignKey("shopee_shops.shop_id"), nullable=False)
    snapshot_date = Column(Date, nullable=False)
    rating = Column(Float, nullable=False)
    rating_count = Column(Integer, nullable=False)
    new_reviews_count = Column(Integer, nullable=False)
    negative_review_rate = Column(Float, nullable=False)
    penalty_points = Column(Integer, nullable=False)
    late_shipment_rate = Column(Float, nullable=False)
    cancellation_rate = Column(Float, nullable=False)
    chat_response_rate = Column(Float, nullable=False)
    avg_chat_response_minutes = Column(Float, nullable=False)
    synced_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (Index("ix_shop_perf_shop_date", "shop_id", "snapshot_date"),)


class MonthlyFinanceSummary(Base):
    """Tổng hợp tài chính theo tháng từ Shopee Escrow/Payment API (get_escrow_detail) —
    khác Order API (chỉ có total_amount gộp, không tách được phí sàn/khuyến mãi/logistics).
    """
    __tablename__ = "monthly_finance_summary"

    id = Column(Integer, primary_key=True, autoincrement=True)
    shop_id = Column(Integer, ForeignKey("shopee_shops.shop_id"), nullable=False)
    month = Column(Date, nullable=False)  # ngày đầu tháng, vd 2025-08-01
    is_partial_month = Column(Boolean, default=False, nullable=False)

    # Doanh thu
    gross_revenue = Column(Float, nullable=False)  # Doanh thu gộp
    completed_order_revenue = Column(Float, nullable=False)  # DT đơn thành công
    net_received = Column(Float, nullable=False)  # Số tiền thực nhận (escrow payout)
    estimated_amount = Column(Float, nullable=False)  # Số tiền tạm tính (đơn chưa settle)

    # Chi phí sàn — mirror field Shopee escrow
    commission_fee = Column(Float, nullable=False)  # Phí cố định
    seller_transaction_fee = Column(Float, nullable=False)  # Phí thanh toán
    service_fee = Column(Float, nullable=False)  # Phí dịch vụ
    other_fee = Column(Float, nullable=False)  # Khác (campaign_fee, credit_card_transaction_fee...)

    # Promotions & Logistics
    shopee_voucher = Column(Float, nullable=False)
    shipping_fee_discount_from_3pl = Column(Float, nullable=False)
    refund_amount = Column(Float, nullable=False)  # âm — số tiền các đơn hoàn
    final_return_to_seller_shipping_fee = Column(Float, nullable=False)

    synced_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (Index("ix_finance_shop_month", "shop_id", "month"),)


class ShopTrafficDaily(Base):
    __tablename__ = "shop_traffic_daily"

    id = Column(Integer, primary_key=True, autoincrement=True)
    shop_id = Column(Integer, ForeignKey("shopee_shops.shop_id"), nullable=False)
    date = Column(Date, nullable=False)
    shop_visits = Column(Integer, nullable=False)
    product_views = Column(Integer, nullable=False)
    followers_total = Column(Integer, nullable=False)
    followers_new = Column(Integer, nullable=False)
    synced_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (Index("ix_traffic_shop_date", "shop_id", "date"),)
