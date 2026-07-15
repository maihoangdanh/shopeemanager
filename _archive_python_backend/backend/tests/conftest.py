import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.models import Base
from shopee_client.config import ShopeeConfig


@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


@pytest.fixture
def config() -> ShopeeConfig:
    return ShopeeConfig(
        partner_id=2039001,
        partner_key="test_partner_key",
        host="https://partner.shopeemobile.com",
        redirect_uri="http://localhost:8000/api/shopee/callback",
    )
