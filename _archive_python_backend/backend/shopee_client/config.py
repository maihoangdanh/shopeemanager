import os
from dataclasses import dataclass


@dataclass
class ShopeeConfig:
    partner_id: int
    partner_key: str
    host: str
    redirect_uri: str


def load_config() -> ShopeeConfig:
    partner_id = os.environ.get("SHOPEE_PARTNER_ID")
    partner_key = os.environ.get("SHOPEE_PARTNER_KEY")
    host = os.environ.get("SHOPEE_HOST", "https://partner.shopeemobile.com")
    redirect_uri = os.environ.get(
        "SHOPEE_REDIRECT_URI", "http://localhost:8000/api/shopee/callback"
    )

    if not partner_id or not partner_key:
        raise RuntimeError(
            "SHOPEE_PARTNER_ID và SHOPEE_PARTNER_KEY chưa được set trong .env. "
            "Xem .claude/skills/shopee-api-integration/references/setup-partner-app.md "
            "để tạo Shopee Open Platform Partner App."
        )

    return ShopeeConfig(
        partner_id=int(partner_id),
        partner_key=partner_key,
        host=host,
        redirect_uri=redirect_uri,
    )
