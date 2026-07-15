import hashlib
import hmac
import time


def sign(
    partner_id: int,
    partner_key: str,
    api_path: str,
    timestamp: int,
    access_token: str = "",
    shop_id: int = 0,
) -> str:
    if access_token:
        base_string = f"{partner_id}{api_path}{timestamp}{access_token}{shop_id}"
    else:
        base_string = f"{partner_id}{api_path}{timestamp}"

    return hmac.new(
        partner_key.encode(), base_string.encode(), hashlib.sha256
    ).hexdigest()


def current_timestamp() -> int:
    return int(time.time())
