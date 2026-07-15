from .config import ShopeeConfig
from .http import signed_get


def get_order_list(
    config: ShopeeConfig,
    access_token: str,
    shop_id: int,
    time_from: int,
    time_to: int,
) -> list[str]:
    order_sns: list[str] = []
    cursor = ""

    while True:
        params = {
            "time_range_field": "create_time",
            "time_from": time_from,
            "time_to": time_to,
            "page_size": 100,
            "cursor": cursor,
        }
        data = signed_get(config, "/api/v2/order/get_order_list", params, access_token, shop_id)
        response = data.get("response", {})
        order_sns.extend(item["order_sn"] for item in response.get("order_list", []))

        if not response.get("more"):
            break
        cursor = response.get("next_cursor", "")

    return order_sns


def get_order_detail(
    config: ShopeeConfig,
    access_token: str,
    shop_id: int,
    order_sn_list: list[str],
) -> list[dict]:
    orders: list[dict] = []

    for i in range(0, len(order_sn_list), 50):
        batch = order_sn_list[i : i + 50]
        params = {"order_sn_list": ",".join(batch)}
        data = signed_get(config, "/api/v2/order/get_order_detail", params, access_token, shop_id)
        orders.extend(data.get("response", {}).get("order_list", []))

    return orders
