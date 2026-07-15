"""Đổi authorization code (một lần, từ OAuth callback) lấy access_token/refresh_token
thật, lưu vào bảng shopee_shops qua token_store.save_tokens(). Code chỉ dùng được 1 lần
và hết hạn nhanh — nếu lỗi error_auth/invalid code, cần lấy code mới qua
get_authorization_url() (xem scripts/print_auth_url.py).

Chạy: cd backend && python -m scripts.exchange_code_once <code>
"""

import os
import sys

from dotenv import load_dotenv

load_dotenv()

from app.database import SessionLocal, engine
from app.models import Base
from shopee_client.auth import exchange_code_for_token
from shopee_client.config import load_config
from shopee_client.http import ShopeeAPIError
from shopee_client.token_store import save_tokens


def main():
    if len(sys.argv) < 2:
        print("Usage: python -m scripts.exchange_code_once <code>")
        sys.exit(1)

    code = sys.argv[1]
    config = load_config()
    shop_id = int(os.environ["SHOPEE_SHOP_ID"])

    try:
        data = exchange_code_for_token(config, code=code, shop_id=shop_id)
    except ShopeeAPIError as e:
        print(f"LOI Shopee API: {e.error} - {e.message}")
        sys.exit(1)

    if "access_token" not in data:
        print("Phan hoi khong co access_token, raw response:")
        print(data)
        sys.exit(1)

    Base.metadata.create_all(engine)
    session = SessionLocal()
    save_tokens(
        session,
        shop_id=data.get("shop_id", shop_id),
        shop_name="Trioderma Official",
        access_token=data["access_token"],
        refresh_token=data["refresh_token"],
        expire_in=data.get("expire_in", 14400),
    )
    session.close()

    print("Doi code thanh cong, da luu vao backend/data.db (bang shopee_shops).")
    print("shop_id:", data.get("shop_id"))
    print("expire_in (giay):", data.get("expire_in"))


if __name__ == "__main__":
    main()
