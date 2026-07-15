from .config import ShopeeConfig
from .http import signed_get


def get_item_list(
    config: ShopeeConfig,
    access_token: str,
    shop_id: int,
    item_status: str = "NORMAL",
) -> list[int]:
    item_ids: list[int] = []
    offset = 0
    page_size = 50

    while True:
        params = {"offset": offset, "page_size": page_size, "item_status": item_status}
        data = signed_get(config, "/api/v2/product/get_item_list", params, access_token, shop_id)
        response = data.get("response", {})
        item_ids.extend(item["item_id"] for item in response.get("item", []))

        if not response.get("has_next_page"):
            break
        offset += page_size

    return item_ids


def get_item_base_info(
    config: ShopeeConfig,
    access_token: str,
    shop_id: int,
    item_ids: list[int],
) -> list[dict]:
    items: list[dict] = []

    for i in range(0, len(item_ids), 50):
        batch = item_ids[i : i + 50]
        params = {"item_id_list": ",".join(str(item_id) for item_id in batch)}
        data = signed_get(config, "/api/v2/product/get_item_base_info", params, access_token, shop_id)
        items.extend(data.get("response", {}).get("item_list", []))

    return items
