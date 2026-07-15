"""Lưu và cấp phát access_token/refresh_token Shopee qua DB (bảng shopee_shops).

Mọi nơi cần gọi Shopee API chỉ cần gọi get_valid_access_token() — hàm tự kiểm tra
hạn, tự refresh khi cần, không phải tự quản lý logic hết hạn ở từng nơi gọi.
"""

from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.models import ShopeeShop

from .auth import refresh_access_token
from .config import ShopeeConfig

REFRESH_MARGIN_SECONDS = 300  # làm mới sớm 5 phút trước khi access_token thật sự hết hạn


def save_tokens(
    session: Session,
    shop_id: int,
    shop_name: str,
    access_token: str,
    refresh_token: str,
    expire_in: int,
) -> ShopeeShop:
    """Lưu token lần đầu (sau OAuth) hoặc ghi đè nếu shop đã tồn tại (upsert)."""
    now = datetime.utcnow()
    shop = session.get(ShopeeShop, shop_id)
    if shop is None:
        shop = ShopeeShop(shop_id=shop_id, created_at=now)
        session.add(shop)

    shop.shop_name = shop_name
    shop.access_token = access_token
    shop.refresh_token = refresh_token
    shop.access_token_expires_at = now + timedelta(seconds=expire_in)
    shop.refresh_token_expires_at = now + timedelta(days=30)
    shop.updated_at = now
    session.commit()
    return shop


def get_valid_access_token(session: Session, config: ShopeeConfig, shop_id: int) -> str:
    """Trả access_token còn hạn — tự refresh và lưu lại nếu sắp/đã hết hạn."""
    shop = session.get(ShopeeShop, shop_id)
    if shop is None:
        raise RuntimeError(
            f"Shop {shop_id} chưa có token trong DB — chạy scripts/exchange_code_once.py "
            "để ủy quyền lần đầu trước."
        )

    now = datetime.utcnow()
    still_valid = shop.access_token_expires_at - timedelta(seconds=REFRESH_MARGIN_SECONDS) > now
    if still_valid:
        return shop.access_token

    data = refresh_access_token(config, refresh_token=shop.refresh_token, shop_id=shop_id)
    shop.access_token = data["access_token"]
    shop.refresh_token = data["refresh_token"]
    shop.access_token_expires_at = now + timedelta(seconds=data.get("expire_in", 14400))
    shop.updated_at = now
    session.commit()
    return shop.access_token
