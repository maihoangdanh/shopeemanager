import requests

from .config import ShopeeConfig
from .http import ShopeeAPIError
from .signing import current_timestamp, sign


def get_authorization_url(config: ShopeeConfig) -> str:
    path = "/api/v2/shop/auth_partner"
    timestamp = current_timestamp()
    query = {
        "partner_id": config.partner_id,
        "timestamp": timestamp,
        "sign": sign(config.partner_id, config.partner_key, path, timestamp),
        "redirect": config.redirect_uri,
    }
    query_string = "&".join(f"{key}={value}" for key, value in query.items())
    return f"{config.host}{path}?{query_string}"


def _post_auth(config: ShopeeConfig, path: str, body: dict) -> dict:
    timestamp = current_timestamp()
    query = {
        "partner_id": config.partner_id,
        "timestamp": timestamp,
        "sign": sign(config.partner_id, config.partner_key, path, timestamp),
    }
    response = requests.post(config.host + path, params=query, json=body, timeout=10)
    data = response.json()
    if data.get("error"):
        raise ShopeeAPIError(data["error"], data.get("message", ""))
    return data


def exchange_code_for_token(config: ShopeeConfig, code: str, shop_id: int) -> dict:
    return _post_auth(
        config,
        "/api/v2/auth/token/get",
        {"code": code, "shop_id": shop_id, "partner_id": config.partner_id},
    )


def refresh_access_token(config: ShopeeConfig, refresh_token: str, shop_id: int) -> dict:
    return _post_auth(
        config,
        "/api/v2/auth/access_token/get",
        {"refresh_token": refresh_token, "shop_id": shop_id, "partner_id": config.partner_id},
    )
