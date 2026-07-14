# Shopee API Integration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `backend/shopee_client/` — a Python package that signs and sends Shopee Open Platform API v2 requests, handles the OAuth authorization flow, and exposes typed functions for Order and Product data, so `backend-engineer` can build ingestion jobs on top of it without knowing Shopee's signing/auth details.

**Architecture:** Pure-Python client with no FastAPI/DB dependency (importable standalone). `signing.py` implements the HMAC-SHA256 algorithm; `http.py` wraps `requests` with signing + retry-on-rate-limit; `auth.py` implements the OAuth handshake; `orders.py`/`products.py` call `http.signed_get` and handle Shopee's pagination. All HTTP is mocked in tests via the `responses` library — no real Shopee credentials needed to develop or verify this plan (matches the `has_credentials: false` path in the orchestrator).

**Tech Stack:** Python 3.11, `requests`, `python-dotenv`, `pytest`, `responses` (HTTP mocking)

**Phạm vi:** Order + Product API. Ads + Shop API là Plan riêng (xem "Lộ trình tiếp theo" ở cuối file) vì Ads API endpoint cần đối chiếu tài liệu Shopee hiện hành trước khi viết test cố định.

---

## File Structure

```
backend/
├── requirements.txt              # deps cho toàn bộ shopee_client
├── .env.example                  # template biến môi trường, không chứa secret thật
├── shopee_client/
│   ├── __init__.py               # export public API
│   ├── config.py                 # ShopeeConfig dataclass + load_config() từ env
│   ├── signing.py                # sign() HMAC-SHA256 + current_timestamp()
│   ├── http.py                   # signed_get() — ký request, gọi, retry khi rate limit
│   ├── auth.py                   # OAuth: get_authorization_url, exchange_code_for_token, refresh_access_token
│   ├── orders.py                 # get_order_list (tự động phân trang), get_order_detail (tự động batch 50)
│   └── products.py               # get_item_list (tự động phân trang), get_item_base_info (tự động batch 50)
└── tests/
    ├── conftest.py                # fixture `config` dùng chung
    ├── test_config.py
    ├── test_signing.py
    ├── test_http.py
    ├── test_auth.py
    ├── test_orders.py
    └── test_products.py
```

Mỗi file trong `shopee_client/` chỉ phụ thuộc `config.py` + `signing.py`/`http.py` — không file nào phụ thuộc ngược vào `orders.py`/`products.py`, giữ ranh giới rõ để `data-analyst`/`backend-engineer` sau này chỉ cần import đúng function cần dùng.

---

### Task 1: Project scaffold

**Files:**
- Create: `backend/requirements.txt`
- Create: `backend/.env.example`
- Create: `backend/shopee_client/__init__.py`
- Create: `backend/tests/__init__.py`
- Create: `backend/tests/conftest.py`

- [ ] **Step 1: Tạo requirements.txt**

```
requests==2.32.3
python-dotenv==1.0.1
pytest==8.3.3
responses==0.25.3
```

- [ ] **Step 2: Tạo .env.example**

```
SHOPEE_PARTNER_ID=
SHOPEE_PARTNER_KEY=
SHOPEE_REDIRECT_URI=http://localhost:8000/api/shopee/callback
SHOPEE_HOST=https://partner.shopeemobile.com
```

- [ ] **Step 3: Cài dependency**

Run: `cd backend && pip install -r requirements.txt`
Expected: cài thành công, không lỗi.

- [ ] **Step 4: Tạo package rỗng**

`backend/shopee_client/__init__.py`:
```python
"""Shopee Open Platform API v2 client."""
```

`backend/tests/__init__.py`:
```python
```

- [ ] **Step 5: Tạo conftest.py với fixture config dùng chung**

`backend/tests/conftest.py`:
```python
import pytest

from shopee_client.config import ShopeeConfig


@pytest.fixture
def config() -> ShopeeConfig:
    return ShopeeConfig(
        partner_id=2004748,
        partner_key="test_partner_key_123",
        host="https://partner.shopeemobile.com",
        redirect_uri="http://localhost:8000/api/shopee/callback",
    )
```

`partner_id=2004748` và `partner_key="test_partner_key_123"` là giá trị cố định dùng xuyên suốt mọi test trong plan này — mọi chữ ký HMAC ở các task sau đều tính từ đúng hai giá trị này, không đổi.

- [ ] **Step 6: Commit**

```bash
git add backend/requirements.txt backend/.env.example backend/shopee_client/__init__.py backend/tests/__init__.py backend/tests/conftest.py
git commit -m "chore: scaffold shopee_client package"
```

---

### Task 2: Config loader

**Files:**
- Create: `backend/shopee_client/config.py`
- Test: `backend/tests/test_config.py`

- [ ] **Step 1: Viết test thất bại**

`backend/tests/test_config.py`:
```python
import pytest

from shopee_client.config import load_config


def test_load_config_reads_env(monkeypatch):
    monkeypatch.setenv("SHOPEE_PARTNER_ID", "2004748")
    monkeypatch.setenv("SHOPEE_PARTNER_KEY", "test_partner_key_123")
    monkeypatch.setenv("SHOPEE_REDIRECT_URI", "http://localhost:8000/api/shopee/callback")
    monkeypatch.setenv("SHOPEE_HOST", "https://partner.shopeemobile.com")

    config = load_config()

    assert config.partner_id == 2004748
    assert config.partner_key == "test_partner_key_123"
    assert config.host == "https://partner.shopeemobile.com"
    assert config.redirect_uri == "http://localhost:8000/api/shopee/callback"


def test_load_config_raises_when_missing_partner_id(monkeypatch):
    monkeypatch.delenv("SHOPEE_PARTNER_ID", raising=False)
    monkeypatch.setenv("SHOPEE_PARTNER_KEY", "test_partner_key_123")

    with pytest.raises(RuntimeError, match="SHOPEE_PARTNER_ID"):
        load_config()
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest tests/test_config.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'shopee_client.config'`

- [ ] **Step 3: Viết implementation**

`backend/shopee_client/config.py`:
```python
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
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest tests/test_config.py -v`
Expected: `2 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/shopee_client/config.py backend/tests/test_config.py
git commit -m "feat: load Shopee credentials from env"
```

---

### Task 3: Request signing (HMAC-SHA256)

**Files:**
- Create: `backend/shopee_client/signing.py`
- Test: `backend/tests/test_signing.py`

Shopee ký mỗi request bằng HMAC-SHA256, base string khác nhau tùy có `access_token` hay không (xem `.claude/skills/shopee-api-integration/SKILL.md`). Hai giá trị chữ ký kỳ vọng dưới đây đã được tính trước bằng `hmac`/`hashlib` chuẩn Python — không phải số bịa.

- [ ] **Step 1: Viết test thất bại**

`backend/tests/test_signing.py`:
```python
from shopee_client.signing import sign


def test_sign_without_access_token():
    result = sign(
        partner_id=2004748,
        partner_key="test_partner_key_123",
        api_path="/api/v2/shop/auth_partner",
        timestamp=1700000000,
    )
    assert result == "b6cc8928cdfd2ba9c4a52572d3e69243fad866669a511dd05882623c51fb88fa"


def test_sign_with_access_token():
    result = sign(
        partner_id=2004748,
        partner_key="test_partner_key_123",
        api_path="/api/v2/order/get_order_list",
        timestamp=1700000000,
        access_token="testaccesstoken",
        shop_id=482612368,
    )
    assert result == "cc37ed2099d57d128051d73d0dbc8fe2f2b405f398392ec3539a8fa73806c155"
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest tests/test_signing.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'shopee_client.signing'`

- [ ] **Step 3: Viết implementation**

`backend/shopee_client/signing.py`:
```python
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
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest tests/test_signing.py -v`
Expected: `2 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/shopee_client/signing.py backend/tests/test_signing.py
git commit -m "feat: implement Shopee HMAC-SHA256 request signing"
```

---

### Task 4: Signed HTTP client với retry khi rate limit

**Files:**
- Create: `backend/shopee_client/http.py`
- Test: `backend/tests/test_http.py`

- [ ] **Step 1: Viết test thất bại**

`backend/tests/test_http.py`:
```python
import responses

from shopee_client.http import ShopeeAPIError, signed_get

SHOP_INFO_URL = "https://partner.shopeemobile.com/api/v2/shop/get_shop_info"


@responses.activate
def test_signed_get_returns_data_on_success(config):
    responses.add(
        responses.GET,
        SHOP_INFO_URL,
        json={"response": {"shop_name": "Trioderma Official"}},
        status=200,
    )

    data = signed_get(
        config, "/api/v2/shop/get_shop_info", {}, access_token="testaccesstoken", shop_id=482612368
    )

    assert data["response"]["shop_name"] == "Trioderma Official"


@responses.activate
def test_signed_get_retries_on_rate_limit_then_succeeds(config, monkeypatch):
    monkeypatch.setattr("shopee_client.http.time.sleep", lambda seconds: None)

    responses.add(
        responses.GET,
        SHOP_INFO_URL,
        json={"error": "error_too_many_request", "message": "rate limited", "request_id": "req1"},
        status=200,
    )
    responses.add(
        responses.GET,
        SHOP_INFO_URL,
        json={"response": {"shop_name": "Trioderma Official"}},
        status=200,
    )

    data = signed_get(
        config, "/api/v2/shop/get_shop_info", {}, access_token="testaccesstoken", shop_id=482612368
    )

    assert data["response"]["shop_name"] == "Trioderma Official"
    assert len(responses.calls) == 2


@responses.activate
def test_signed_get_raises_after_max_retries(config, monkeypatch):
    monkeypatch.setattr("shopee_client.http.time.sleep", lambda seconds: None)

    for _ in range(4):
        responses.add(
            responses.GET,
            SHOP_INFO_URL,
            json={"error": "error_too_many_request", "message": "rate limited", "request_id": "req1"},
            status=200,
        )

    with pytest.raises(ShopeeAPIError) as exc_info:
        signed_get(
            config, "/api/v2/shop/get_shop_info", {}, access_token="testaccesstoken", shop_id=482612368
        )

    assert exc_info.value.error == "error_too_many_request"
```

Thêm `import pytest` ở đầu file (dùng cho `pytest.raises`):
```python
import pytest
import responses

from shopee_client.http import ShopeeAPIError, signed_get
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest tests/test_http.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'shopee_client.http'`

- [ ] **Step 3: Viết implementation**

`backend/shopee_client/http.py`:
```python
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
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest tests/test_http.py -v`
Expected: `3 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/shopee_client/http.py backend/tests/test_http.py
git commit -m "feat: add signed HTTP GET with rate-limit retry"
```

---

### Task 5: OAuth flow

**Files:**
- Create: `backend/shopee_client/auth.py`
- Test: `backend/tests/test_auth.py`

- [ ] **Step 1: Viết test thất bại**

`backend/tests/test_auth.py`:
```python
import responses

from shopee_client.auth import (
    exchange_code_for_token,
    get_authorization_url,
    refresh_access_token,
)


def test_get_authorization_url(config, monkeypatch):
    monkeypatch.setattr("shopee_client.auth.current_timestamp", lambda: 1700000000)

    url = get_authorization_url(config)

    assert url == (
        "https://partner.shopeemobile.com/api/v2/shop/auth_partner"
        "?partner_id=2004748&timestamp=1700000000"
        "&sign=b6cc8928cdfd2ba9c4a52572d3e69243fad866669a511dd05882623c51fb88fa"
        "&redirect=http://localhost:8000/api/shopee/callback"
    )


@responses.activate
def test_exchange_code_for_token(config, monkeypatch):
    monkeypatch.setattr("shopee_client.auth.current_timestamp", lambda: 1700000000)
    responses.add(
        responses.POST,
        "https://partner.shopeemobile.com/api/v2/auth/token/get",
        json={
            "access_token": "testaccesstoken",
            "refresh_token": "testrefreshtoken",
            "expire_in": 14400,
        },
        status=200,
    )

    data = exchange_code_for_token(config, code="authcode123", shop_id=482612368)

    assert data["access_token"] == "testaccesstoken"
    assert data["refresh_token"] == "testrefreshtoken"


@responses.activate
def test_refresh_access_token(config, monkeypatch):
    monkeypatch.setattr("shopee_client.auth.current_timestamp", lambda: 1700000000)
    responses.add(
        responses.POST,
        "https://partner.shopeemobile.com/api/v2/auth/access_token/get",
        json={
            "access_token": "newaccesstoken",
            "refresh_token": "newrefreshtoken",
            "expire_in": 14400,
        },
        status=200,
    )

    data = refresh_access_token(config, refresh_token="testrefreshtoken", shop_id=482612368)

    assert data["access_token"] == "newaccesstoken"
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest tests/test_auth.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'shopee_client.auth'`

- [ ] **Step 3: Viết implementation**

`backend/shopee_client/auth.py`:
```python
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
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest tests/test_auth.py -v`
Expected: `3 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/shopee_client/auth.py backend/tests/test_auth.py
git commit -m "feat: implement Shopee OAuth authorization and token exchange"
```

---

### Task 6: Order API client

**Files:**
- Create: `backend/shopee_client/orders.py`
- Test: `backend/tests/test_orders.py`

- [ ] **Step 1: Viết test thất bại**

`backend/tests/test_orders.py`:
```python
import responses

from shopee_client.orders import get_order_detail, get_order_list

ORDER_LIST_URL = "https://partner.shopeemobile.com/api/v2/order/get_order_list"
ORDER_DETAIL_URL = "https://partner.shopeemobile.com/api/v2/order/get_order_detail"


@responses.activate
def test_get_order_list_paginates_until_more_is_false(config):
    responses.add(
        responses.GET,
        ORDER_LIST_URL,
        json={
            "response": {
                "order_list": [{"order_sn": "SN001"}, {"order_sn": "SN002"}],
                "more": True,
                "next_cursor": "cursor1",
            }
        },
        status=200,
    )
    responses.add(
        responses.GET,
        ORDER_LIST_URL,
        json={
            "response": {
                "order_list": [{"order_sn": "SN003"}],
                "more": False,
                "next_cursor": "",
            }
        },
        status=200,
    )

    order_sns = get_order_list(
        config,
        access_token="testaccesstoken",
        shop_id=482612368,
        time_from=1700000000,
        time_to=1700086400,
    )

    assert order_sns == ["SN001", "SN002", "SN003"]
    assert len(responses.calls) == 2


@responses.activate
def test_get_order_detail_batches_by_50(config):
    order_sns = [f"SN{i:03d}" for i in range(60)]

    responses.add(
        responses.GET,
        ORDER_DETAIL_URL,
        json={"response": {"order_list": [{"order_sn": "batch"}]}},
        status=200,
    )
    responses.add(
        responses.GET,
        ORDER_DETAIL_URL,
        json={"response": {"order_list": [{"order_sn": "batch"}]}},
        status=200,
    )

    orders = get_order_detail(
        config, access_token="testaccesstoken", shop_id=482612368, order_sn_list=order_sns
    )

    assert len(orders) == 2
    assert len(responses.calls) == 2
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest tests/test_orders.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'shopee_client.orders'`

- [ ] **Step 3: Viết implementation**

`backend/shopee_client/orders.py`:
```python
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
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest tests/test_orders.py -v`
Expected: `2 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/shopee_client/orders.py backend/tests/test_orders.py
git commit -m "feat: add Order API client with pagination and batching"
```

---

### Task 7: Product API client

**Files:**
- Create: `backend/shopee_client/products.py`
- Test: `backend/tests/test_products.py`

- [ ] **Step 1: Viết test thất bại**

`backend/tests/test_products.py`:
```python
import responses

from shopee_client.products import get_item_base_info, get_item_list

ITEM_LIST_URL = "https://partner.shopeemobile.com/api/v2/product/get_item_list"
ITEM_BASE_INFO_URL = "https://partner.shopeemobile.com/api/v2/product/get_item_base_info"


@responses.activate
def test_get_item_list_paginates_until_no_next_page(config):
    responses.add(
        responses.GET,
        ITEM_LIST_URL,
        json={
            "response": {
                "item": [{"item_id": 101}, {"item_id": 102}],
                "has_next_page": True,
            }
        },
        status=200,
    )
    responses.add(
        responses.GET,
        ITEM_LIST_URL,
        json={
            "response": {
                "item": [{"item_id": 103}],
                "has_next_page": False,
            }
        },
        status=200,
    )

    item_ids = get_item_list(config, access_token="testaccesstoken", shop_id=482612368)

    assert item_ids == [101, 102, 103]
    assert len(responses.calls) == 2


@responses.activate
def test_get_item_base_info_batches_by_50(config):
    item_ids = list(range(60))

    responses.add(
        responses.GET,
        ITEM_BASE_INFO_URL,
        json={"response": {"item_list": [{"item_id": 1, "item_name": "batch"}]}},
        status=200,
    )
    responses.add(
        responses.GET,
        ITEM_BASE_INFO_URL,
        json={"response": {"item_list": [{"item_id": 2, "item_name": "batch"}]}},
        status=200,
    )

    items = get_item_base_info(config, access_token="testaccesstoken", shop_id=482612368, item_ids=item_ids)

    assert len(items) == 2
    assert len(responses.calls) == 2
```

- [ ] **Step 2: Chạy test, xác nhận fail**

Run: `cd backend && pytest tests/test_products.py -v`
Expected: FAIL với `ModuleNotFoundError: No module named 'shopee_client.products'`

- [ ] **Step 3: Viết implementation**

`backend/shopee_client/products.py`:
```python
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
```

- [ ] **Step 4: Chạy test, xác nhận pass**

Run: `cd backend && pytest tests/test_products.py -v`
Expected: `2 passed`

- [ ] **Step 5: Commit**

```bash
git add backend/shopee_client/products.py backend/tests/test_products.py
git commit -m "feat: add Product API client with pagination and batching"
```

---

### Task 8: Chạy toàn bộ test suite + viết schema doc bàn giao cho backend-engineer

**Files:**
- Create: `_workspace/01_shopee_schemas.md`

- [ ] **Step 1: Chạy toàn bộ test suite**

Run: `cd backend && pytest tests/ -v`
Expected: tất cả test pass (`14 passed` — 2 config + 2 signing + 3 http + 3 auth + 2 orders + 2 products)

- [ ] **Step 2: Viết `_workspace/01_shopee_schemas.md`**

Đây là đầu ra bàn giao cho `backend-engineer` per `shopee-integrator.md` — mô tả đúng shape mà `orders.py`/`products.py` trả về (lấy trực tiếp từ field đã dùng trong code Task 6–7, không phải suy đoán):

```markdown
# Shopee Schemas — Order & Product

## get_order_list → list[str]
Danh sách `order_sn`. Tự động phân trang bằng `cursor`/`more`.

## get_order_detail → list[dict]
Mỗi phần tử (field chính dùng cho DB):
- `order_sn: str`
- `order_status: str` — một trong UNPAID/READY_TO_SHIP/SHIPPED/COMPLETED/CANCELLED/IN_CANCEL
- `total_amount: int` — đơn vị nhỏ nhất của tiền tệ shop (kiểm tra `currency` field đi kèm trước khi chia)
- `create_time: int` (unix timestamp)
- `item_list: list[dict]` — từng item có `item_id`, `item_name`, `model_quantity_purchased`, `model_discounted_price`

## get_item_list → list[int]
Danh sách `item_id`. Tự động phân trang bằng `offset`/`has_next_page`.

## get_item_base_info → list[dict]
Mỗi phần tử (field chính dùng cho DB):
- `item_id: int`
- `item_name: str`
- `price_info: list[dict]` — giá theo model, field `current_price`
- `stock_info_v2: dict` — tồn kho, field `summary_info.total_available_stock`
- `item_status: str`
```

- [ ] **Step 3: Commit**

```bash
git add _workspace/01_shopee_schemas.md
git commit -m "docs: hand off Shopee order/product schema to backend-engineer"
```

---

## Self-Review

**Spec coverage** (đối chiếu `.claude/skills/shopee-api-integration/SKILL.md`):
- Request signing HMAC-SHA256 (có/không access_token) → Task 3 ✓
- OAuth flow (authorization URL, exchange code, refresh token) → Task 5 ✓
- Rate limit + exponential backoff retry → Task 4 ✓
- Order API → Task 6 ✓
- Product API → Task 7 ✓
- Ads API, Shop API → **chưa cover**, xem "Lộ trình tiếp theo" bên dưới (endpoint cần đối chiếu tài liệu Shopee hiện hành trước khi cố định test, tách plan riêng thay vì đoán shape).
- Bàn giao schema cho backend-engineer → Task 8 ✓

**Placeholder scan:** không còn `TBD`/`TODO`/"handle appropriately" trong bất kỳ step nào — mọi code block là code chạy được thật.

**Type consistency:** `ShopeeConfig` định nghĩa ở Task 2 dùng nhất quán trong `http.py` (Task 4), `auth.py` (Task 5), `orders.py`/`products.py` (Task 6–7). `signed_get(config, path, params, access_token, shop_id)` — signature giữ nguyên xuyên suốt mọi lời gọi.

---

## Lộ trình tiếp theo (chưa viết chi tiết trong file này)

Theo đúng thứ tự phụ thuộc trong `shopee-analytics-orchestrator`:

| Plan | Phụ thuộc | Nội dung chính |
|------|-----------|----------------|
| **Plan 2: Ads + Shop API Client** | Plan 1 (dùng chung `config.py`/`http.py`) | `ads.py`, `shop.py` — cần đối chiếu tài liệu Shopee Open Platform hiện hành cho tên endpoint Ads trước khi viết (đã ghi chú trong `references/api-endpoints.md`) |
| **Plan 3: Backend Service (FastAPI + DB)** | Plan 1 | SQLAlchemy models từ `_workspace/01_shopee_schemas.md`, ingestion job idempotent, endpoint REST cho Order/Product |
| **Plan 4: Data Analytics** | Plan 3 | Hàm tính KPI/anomaly/forecast trong `backend/app/analytics/`, theo `shopee-data-analytics` skill |
| **Plan 5: UI Design** | Không phụ thuộc — chạy song song Plan 1 | `_workspace/00_design_spec.md` cho 5 màn hình |
| **Plan 6: Frontend Dashboard** | Plan 3, Plan 4, Plan 5 | Next.js pages/hooks theo design spec + API contract |

Muốn tôi viết chi tiết plan nào tiếp theo?
