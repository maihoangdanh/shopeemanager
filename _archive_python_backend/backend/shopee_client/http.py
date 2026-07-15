import time

import requests

from .config import ShopeeConfig
from .signing import current_timestamp, sign

MAX_RETRIES = 3


class ShopeeAPIError(Exception):
    def __init__(self, error: str, message: str, request_id: str = ""):
        self.error = error
        self.message = message
        self.request_id = request_id
        super().__init__(f"{error}: {message}")


def signed_get(
    config: ShopeeConfig,
    path: str,
    params: dict,
    access_token: str = "",
    shop_id: int = 0,
) -> dict:
    attempt = 0
    backoff_seconds = 1

    while True:
        timestamp = current_timestamp()
        query = {
            "partner_id": config.partner_id,
            "timestamp": timestamp,
            "sign": sign(config.partner_id, config.partner_key, path, timestamp, access_token, shop_id),
        }
        if access_token:
            query["access_token"] = access_token
            query["shop_id"] = shop_id
        query.update(params)

        response = requests.get(config.host + path, params=query, timeout=10)
        data = response.json()

        if data.get("error"):
            if data["error"] == "error_too_many_request" and attempt < MAX_RETRIES:
                attempt += 1
                time.sleep(backoff_seconds)
                backoff_seconds *= 2
                continue
            raise ShopeeAPIError(data["error"], data.get("message", ""), data.get("request_id", ""))

        return data
