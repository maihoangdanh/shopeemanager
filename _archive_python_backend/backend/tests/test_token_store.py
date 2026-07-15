from datetime import datetime, timedelta

import responses

from app.models import ShopeeShop
from shopee_client.token_store import get_valid_access_token, save_tokens

REFRESH_URL = "https://partner.shopeemobile.com/api/v2/auth/access_token/get"


def test_save_tokens_creates_new_shop(db_session):
    shop = save_tokens(
        db_session, shop_id=1504622119, shop_name="Trioderma Official",
        access_token="tok_abc", refresh_token="refresh_abc", expire_in=14400,
    )

    assert shop.shop_id == 1504622119
    assert shop.access_token == "tok_abc"
    assert shop.refresh_token == "refresh_abc"
    assert shop.access_token_expires_at > datetime.utcnow()

    fetched = db_session.get(ShopeeShop, 1504622119)
    assert fetched.access_token == "tok_abc"


def test_save_tokens_upserts_existing_shop(db_session):
    save_tokens(db_session, 1504622119, "Trioderma Official", "old_tok", "old_refresh", 14400)
    save_tokens(db_session, 1504622119, "Trioderma Official", "new_tok", "new_refresh", 14400)

    rows = db_session.query(ShopeeShop).filter(ShopeeShop.shop_id == 1504622119).all()
    assert len(rows) == 1
    assert rows[0].access_token == "new_tok"


@responses.activate
def test_get_valid_access_token_returns_existing_when_not_expired(db_session, config):
    save_tokens(db_session, 1504622119, "Trioderma Official", "tok_valid", "refresh_valid", 14400)

    token = get_valid_access_token(db_session, config, 1504622119)

    assert token == "tok_valid"
    assert len(responses.calls) == 0  # không được gọi refresh khi token còn hạn


@responses.activate
def test_get_valid_access_token_refreshes_when_expired(db_session, config):
    shop = save_tokens(db_session, 1504622119, "Trioderma Official", "tok_old", "refresh_old", 14400)
    shop.access_token_expires_at = datetime.utcnow() - timedelta(minutes=1)
    db_session.commit()

    responses.add(
        responses.POST, REFRESH_URL,
        json={"access_token": "tok_new", "refresh_token": "refresh_new", "expire_in": 14400},
        status=200,
    )

    token = get_valid_access_token(db_session, config, 1504622119)

    assert token == "tok_new"
    assert len(responses.calls) == 1
    fetched = db_session.get(ShopeeShop, 1504622119)
    assert fetched.access_token == "tok_new"
    assert fetched.refresh_token == "refresh_new"


@responses.activate
def test_get_valid_access_token_refreshes_when_within_margin(db_session, config):
    """Còn hạn nhưng dưới ngưỡng REFRESH_MARGIN_SECONDS (5 phút) — vẫn phải refresh sớm."""
    shop = save_tokens(db_session, 1504622119, "Trioderma Official", "tok_old", "refresh_old", 14400)
    shop.access_token_expires_at = datetime.utcnow() + timedelta(seconds=60)
    db_session.commit()

    responses.add(
        responses.POST, REFRESH_URL,
        json={"access_token": "tok_new", "refresh_token": "refresh_new", "expire_in": 14400},
        status=200,
    )

    token = get_valid_access_token(db_session, config, 1504622119)

    assert token == "tok_new"


def test_get_valid_access_token_raises_when_shop_not_found(db_session, config):
    try:
        get_valid_access_token(db_session, config, 999999)
        assert False, "expected RuntimeError"
    except RuntimeError as e:
        assert "999999" in str(e)
