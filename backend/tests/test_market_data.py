"""Backend tests for LiquidityLens live data endpoints"""
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # fallback to frontend .env
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL"):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")


@pytest.fixture
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


def test_status(client):
    r = client.get(f"{BASE_URL}/api/market/status", timeout=30)
    assert r.status_code == 200
    data = r.json()
    print("STATUS:", data)
    assert "markets" in data or isinstance(data, dict)


def test_quotes_crypto(client):
    r = client.get(f"{BASE_URL}/api/market/quotes?market=crypto", timeout=30)
    assert r.status_code == 200
    data = r.json()
    print("QUOTES crypto keys:", list(data.keys()) if isinstance(data, dict) else type(data))
    assert data  # non-empty


def test_quotes_forex(client):
    r = client.get(f"{BASE_URL}/api/market/quotes?market=forex", timeout=30)
    assert r.status_code == 200


def test_quotes_us(client):
    r = client.get(f"{BASE_URL}/api/market/quotes?market=us", timeout=30)
    assert r.status_code == 200


def test_candles_btc(client):
    r = client.get(f"{BASE_URL}/api/market/candles?symbol=BTC/USD&timeframe=1H", timeout=30)
    assert r.status_code == 200
    data = r.json()
    assert "candles" in data or isinstance(data, list)
    candles = data.get("candles") if isinstance(data, dict) else data
    assert candles and len(candles) > 0
    print(f"BTC candles count: {len(candles)}")


def test_candles_eur(client):
    r = client.get(f"{BASE_URL}/api/market/candles?symbol=EUR/USD&timeframe=1H", timeout=30)
    assert r.status_code == 200


def test_news(client):
    r = client.get(f"{BASE_URL}/api/market/news", timeout=30)
    assert r.status_code == 200
    data = r.json()
    items = data.get("items") or data.get("news") or data if isinstance(data, (list, dict)) else []
    print(f"News response keys: {list(data.keys()) if isinstance(data, dict) else 'list'}")
    assert data


def test_calendar_fallback(client):
    r = client.get(f"{BASE_URL}/api/market/calendar", timeout=30)
    # Expected 503 per briefing (Finnhub 403) - frontend falls back to simulated
    print(f"Calendar status: {r.status_code}")
    assert r.status_code in [200, 503]
