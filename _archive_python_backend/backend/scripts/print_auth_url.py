"""In URL ủy quyền Shopee OAuth mới — dùng khi code cũ hết hạn, cần authorize lại.

Chạy: cd backend && python -m scripts.print_auth_url
"""

from dotenv import load_dotenv

load_dotenv()

from shopee_client.auth import get_authorization_url
from shopee_client.config import load_config


def main():
    print(get_authorization_url(load_config()))


if __name__ == "__main__":
    main()
