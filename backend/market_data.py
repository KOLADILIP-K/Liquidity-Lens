"""
Live market-data service — provider adapters, MongoDB caching, normalized API.

All provider keys are backend-only env vars. Any provider without a key simply
returns unavailable, and the frontend falls back to the simulated engine with
its SIMULATED label — partial go-live is by design.
"""

import asyncio
import json
import logging
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
from fastapi import APIRouter, HTTPException, Query

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/market", tags=["market"])

_db = None


def init_market_db(db):
    global _db
    _db = db


INSTRUMENTS = json.loads((Path(__file__).parent / "instruments.json").read_text())
BY_SYMBOL = {i["symbol"]: i for i in INSTRUMENTS}

KEYS = {
    "coingecko": os.environ.get("COINGECKO_API_KEY"),
    "twelvedata": os.environ.get("TWELVEDATA_API_KEY"),
    "massive": os.environ.get("MASSIVE_API_KEY"),
    "upstox": os.environ.get("UPSTOX_ACCESS_TOKEN"),
    "marketaux": os.environ.get("MARKETAUX_API_TOKEN"),
    "finnhub": os.environ.get("FINNHUB_API_KEY"),
}

TF_SECONDS = {"1m": 60, "5m": 300, "15m": 900, "30m": 1800, "1H": 3600, "4H": 14400, "1D": 86400}

COINGECKO_IDS = {
    "BTC/USD": "bitcoin", "ETH/USD": "ethereum", "BNB/USD": "binancecoin",
    "SOL/USD": "solana", "XRP/USD": "ripple", "DOGE/USD": "dogecoin",
    "ADA/USD": "cardano", "TRX/USD": "tron", "AVAX/USD": "avalanche-2",
    "LINK/USD": "chainlink", "TON/USD": "the-open-network", "BCH/USD": "bitcoin-cash",
    "DOT/USD": "polkadot", "LTC/USD": "litecoin", "SUI/USD": "sui",
    "HBAR/USD": "hedera-hashgraph", "XLM/USD": "stellar", "SHIB/USD": "shiba-inu",
    "UNI/USD": "uniswap", "AAVE/USD": "aave", "NEAR/USD": "near",
    "APT/USD": "aptos", "ICP/USD": "internet-computer", "PEPE/USD": "pepe",
    "FIL/USD": "filecoin", "ATOM/USD": "cosmos", "ARB/USD": "arbitrum",
    "OP/USD": "optimism", "INJ/USD": "injective-protocol", "RNDR/USD": "render-token",
    "MKR/USD": "maker", "IMX/USD": "immutable-x", "STX/USD": "stacks",
    "CRO/USD": "crypto-com-chain", "VET/USD": "vechain", "FTM/USD": "fantom",
    "ALGO/USD": "algorand", "GRT/USD": "the-graph", "SAND/USD": "the-sandbox",
    "MANA/USD": "decentraland", "AXS/USD": "axie-infinity", "THETA/USD": "theta-token",
    "EGLD/USD": "elrond-erd-2", "XTZ/USD": "tezos", "EOS/USD": "eos",
    "KAVA/USD": "kava", "APE/USD": "apecoin", "CHZ/USD": "chiliz",
    "COMP/USD": "compound-governance-token", "SNX/USD": "synthetix-network-token",
}
ID_TO_SYMBOL = {v: k for k, v in COINGECKO_IDS.items()}

TWELVE_SYMBOL = {"USOIL": "WTI/USD"}
TWELVE_TO_INTERNAL = {v: k for k, v in TWELVE_SYMBOL.items()}

MASSIVE_TICKER = {"BRK-B": "BRK.B"}
MASSIVE_TO_INTERNAL = {v: k for k, v in MASSIVE_TICKER.items()}

UPSTOX_KEYS = {
    "NIFTY 50": "NSE_INDEX|Nifty 50",
    "BANK NIFTY": "NSE_INDEX|Nifty Bank",
    "SENSEX": "BSE_INDEX|SENSEX",
    "FINNIFTY": "NSE_INDEX|Nifty Fin Service",
    "RELIANCE": "NSE_EQ|INE002A01018",
    "TCS": "NSE_EQ|INE467B01029",
    "HDFCBANK": "NSE_EQ|INE040A01034",
    "ICICIBANK": "NSE_EQ|INE090A01021",
    "INFY": "NSE_EQ|INE009A01021",
    "SBIN": "NSE_EQ|INE062A01020",
    "ITC": "NSE_EQ|INE154A01025",
    "LT": "NSE_EQ|INE018A01030",
    "BHARTIARTL": "NSE_EQ|INE397D01024",
    "TATAMOTORS": "NSE_EQ|INE155A01022",
    "HINDUNILVR": "NSE_EQ|INE030A01027",
    "AXISBANK": "NSE_EQ|INE238A01034",
    "KOTAKBANK": "NSE_EQ|INE237A01028",
    "MARUTI": "NSE_EQ|INE585B01010",
    "TITAN": "NSE_EQ|INE280A01028",
}
UPSTOX_TO_INTERNAL = {v: k for k, v in UPSTOX_KEYS.items()}

TWELVE_INTERVAL = {"1m": "1min", "5m": "5min", "15m": "15min", "30m": "30min", "1H": "1h", "4H": "4h", "1D": "1day"}
MASSIVE_AGG = {"1m": (1, "minute", 21), "5m": (5, "minute", 30), "15m": (15, "minute", 60),
               "30m": (30, "minute", 60), "1H": (1, "hour", 60), "4H": (4, "hour", 120), "1D": (1, "day", 400)}
UPSTOX_UNIT = {"1m": ("minutes", 1), "5m": ("minutes", 5), "15m": ("minutes", 15), "30m": ("minutes", 30),
               "1H": ("hours", 1), "4H": ("hours", 4), "1D": ("days", 1)}
CG_DAYS = {"1m": 2, "5m": 2, "15m": 14, "30m": 14, "1H": 30, "4H": 30, "1D": 365}
# /ohlc allowed days only (CoinGecko free): 1,2,7,14,30,90,180,365
CG_OHLC_DAYS = {"1m": 2, "5m": 2, "15m": 14, "30m": 14, "1H": 30, "4H": 30, "1D": 365}

NEWS_QUERIES = {
    "crypto": {"search": "bitcoin OR ethereum OR crypto"},
    "forex": {"search": "forex OR currency OR dollar"},
    "us-stocks": {"countries": "us"},
    "indian-markets": {"countries": "in"},
}

_client: httpx.AsyncClient | None = None


def http() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(timeout=20.0)
    return _client


async def cache_get(key):
    doc = await _db.market_cache.find_one({"_id": key})
    if not doc or not doc.get("expires_at"):
        return None
    expires = doc["expires_at"]
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires > datetime.now(timezone.utc):
        return doc["payload"]
    return None


async def cache_set(key, payload, ttl_seconds):
    await _db.market_cache.update_one(
        {"_id": key},
        {"$set": {"payload": payload, "expires_at": datetime.now(timezone.utc) + timedelta(seconds=ttl_seconds)}},
        upsert=True,
    )


@router.get("/status")
async def market_status():
    """Which providers have keys configured — presence only, never values."""
    live = {k: bool(v) for k, v in KEYS.items()}
    fx = live["twelvedata"]
    return {
        "providers": live,
        "categories": {
            "crypto": "live" if live["coingecko"] else "simulated",
            "forex": "live" if fx else "simulated",
            "commodity": "live" if fx else "simulated",
            "us": "delayed" if live["massive"] else "simulated",
            "india": "live" if live["upstox"] else "simulated",
            "index": "live" if live["upstox"] else "simulated",
            "news": "live" if live["marketaux"] else "simulated",
            "calendar": "live",  # PipAtlas is keyless/free
        },
    }


# ── Quotes ────────────────────────────────────────────────────────────────


async def fetch_coingecko_quotes(out):
    ids = ",".join(COINGECKO_IDS.values())
    r = await http().get(
        "https://api.coingecko.com/api/v3/coins/markets",
        params={"vs_currency": "usd", "ids": ids, "price_change_percentage": "24h"},
        headers={"x-cg-demo-api-key": KEYS["coingecko"]},
    )
    r.raise_for_status()
    for coin in r.json():
        sym = ID_TO_SYMBOL.get(coin["id"])
        if sym:
            out[sym] = {
                "price": coin.get("current_price"),
                "changePct": coin.get("price_change_percentage_24h"),
                "marketCap": coin.get("market_cap"),
                "state": "live",
            }


async def fetch_twelvedata_quotes(out):
    internal = [i["symbol"] for i in INSTRUMENTS if i["category"] in ("forex", "commodity")]
    param = ",".join(TWELVE_SYMBOL.get(s, s) for s in internal)
    r = await http().get(
        "https://api.twelvedata.com/quote",
        params={"symbol": param},
        headers={"Authorization": f"apikey {KEYS['twelvedata']}"},
    )
    r.raise_for_status()
    data = r.json()
    if isinstance(data, dict) and "close" in data:  # single-symbol shape
        data = {internal[0]: data}
    for tsym, q in data.items():
        if not isinstance(q, dict) or "close" not in q:
            continue
        sym = TWELVE_TO_INTERNAL.get(tsym, tsym)
        try:
            out[sym] = {
                "price": float(q["close"]),
                "changePct": float(q.get("percent_change") or 0),
                "state": "live",
            }
        except (TypeError, ValueError):
            continue


async def fetch_massive_quotes(out):
    base = os.environ.get("MASSIVE_BASE_URL", "https://api.massive.com")
    tickers = [MASSIVE_TICKER.get(i["symbol"], i["symbol"]) for i in INSTRUMENTS if i["category"] == "us"]
    r = await http().get(
        f"{base}/v2/snapshot/locale/us/markets/stocks/tickers",
        params={"tickers": ",".join(tickers)},
        headers={"Authorization": f"Bearer {KEYS['massive']}"},
    )
    r.raise_for_status()
    for t in r.json().get("tickers", []):
        sym = MASSIVE_TO_INTERNAL.get(t.get("ticker"), t.get("ticker"))
        day = t.get("day") or {}
        prev = t.get("prevDay") or {}
        price = day.get("c") or prev.get("c")
        if sym and price:
            out[sym] = {
                "price": price,
                "changePct": t.get("todaysChangePerc"),
                "state": "delayed",
            }


async def fetch_upstox_quotes(out):
    r = await http().get(
        "https://api.upstox.com/v3/market-quote/ohlc",
        params={"instrument_key": ",".join(UPSTOX_KEYS.values()), "interval": "1d"},
        headers={"Accept": "application/json", "Authorization": f"Bearer {KEYS['upstox']}"},
    )
    r.raise_for_status()
    for key, v in r.json().get("data", {}).items():
        sym = UPSTOX_TO_INTERNAL.get(key)
        price = v.get("last_price")
        prev = (v.get("ohlc") or {}).get("c")
        if sym and price:
            change = None
            if prev:
                change = round((price - prev) / prev * 100, 2)
            out[sym] = {"price": price, "changePct": change, "state": "live"}


QUOTE_FETCHERS = {
    "coingecko": fetch_coingecko_quotes,
    "twelvedata": fetch_twelvedata_quotes,
    "massive": fetch_massive_quotes,
    "upstox": fetch_upstox_quotes,
}


@router.get("/quotes")
async def quotes():
    cached = await cache_get("quotes")
    if cached:
        return cached
    out = {}
    tasks = [fetcher(out) for name, fetcher in QUOTE_FETCHERS.items() if KEYS.get(name)]
    if tasks:
        results = await asyncio.gather(*tasks, return_exceptions=True)
        for name, res in zip([n for n in QUOTE_FETCHERS if KEYS.get(n)], results):
            if isinstance(res, Exception):
                logger.warning("quotes fetcher %s failed: %s", name, res)
    payload = {"quotes": out, "updatedAt": datetime.now(timezone.utc).isoformat()}
    await cache_set("quotes", payload, 45)
    return payload


# ── Candles ───────────────────────────────────────────────────────────────


def bucket_prices(prices, step):
    bars = {}
    for ts_ms, price in prices:
        t = (ts_ms // 1000) // step * step
        if t in bars:
            b = bars[t]
            b["high"] = max(b["high"], price)
            b["low"] = min(b["low"], price)
            b["close"] = price
        else:
            bars[t] = {"time": t, "open": price, "high": price, "low": price, "close": price}
    return [bars[t] for t in sorted(bars)][-240:]


async def candles_coingecko(symbol, step, tf):
    coin_id = COINGECKO_IDS[symbol]
    days = CG_OHLC_DAYS[tf]
    r = await http().get(
        f"https://api.coingecko.com/api/v3/coins/{coin_id}/ohlc",
        params={"vs_currency": "usd", "days": days},
        headers={"x-cg-demo-api-key": KEYS["coingecko"]},
    )
    r.raise_for_status()
    raw = r.json()  # [[ts_ms, open, high, low, close], ...]
    src = [
        {"time": c[0] // 1000, "open": c[1], "high": c[2], "low": c[3], "close": c[4]}
        for c in raw
    ]
    # Rebucket source bars (30m or 4h) into the requested timeframe.
    bars = {}
    for b in src:
        t = (b["time"] // step) * step
        if t in bars:
            agg = bars[t]
            agg["high"] = max(agg["high"], b["high"])
            agg["low"] = min(agg["low"], b["low"])
            agg["close"] = b["close"]
        else:
            bars[t] = {"time": t, "open": b["open"], "high": b["high"], "low": b["low"], "close": b["close"]}
    out = [bars[t] for t in sorted(bars)]
    return out[-240:], "live"


async def candles_twelvedata(symbol, tf):
    tsym = TWELVE_SYMBOL.get(symbol, symbol)
    r = await http().get(
        "https://api.twelvedata.com/time_series",
        params={"symbol": tsym, "interval": TWELVE_INTERVAL[tf], "outputsize": 240, "timezone": "UTC"},
        headers={"Authorization": f"apikey {KEYS['twelvedata']}"},
    )
    data = r.json()
    if data.get("status") == "error":
        raise HTTPException(502, data.get("message", "Twelve Data error"))
    bars = []
    for v in reversed(data.get("values", [])):
        t = int(datetime.fromisoformat(v["datetime"]).replace(tzinfo=timezone.utc).timestamp())
        bars.append({"time": t, "open": float(v["open"]), "high": float(v["high"]),
                     "low": float(v["low"]), "close": float(v["close"])})
    return bars, "live"


async def candles_massive(symbol, tf):
    base = os.environ.get("MASSIVE_BASE_URL", "https://api.massive.com")
    mult, span, days = MASSIVE_AGG[tf]
    end = datetime.now(timezone.utc).date()
    start = end - timedelta(days=days)
    ticker = MASSIVE_TICKER.get(symbol, symbol)
    r = await http().get(
        f"{base}/v2/aggs/ticker/{ticker}/range/{mult}/{span}/{start}/{end}",
        params={"adjusted": "true", "sort": "asc", "limit": 50000},
        headers={"Authorization": f"Bearer {KEYS['massive']}"},
    )
    r.raise_for_status()
    bars = [{"time": b["t"] // 1000, "open": b["o"], "high": b["h"], "low": b["l"], "close": b["c"]}
            for b in r.json().get("results", [])]
    return bars[-240:], "delayed"


async def candles_upstox(symbol, tf):
    if symbol not in UPSTOX_KEYS:
        raise HTTPException(404, "instrument not mapped for the India provider")
    unit, step = UPSTOX_UNIT[tf]
    end = datetime.now(timezone.utc).date()
    start = end - timedelta(days=40 if unit != "days" else 400)
    r = await http().get(
        f"https://api.upstox.com/v3/historical-candle/{UPSTOX_KEYS[symbol]}/{unit}/{step}/{end}/{start}",
        headers={"Accept": "application/json", "Authorization": f"Bearer {KEYS['upstox']}"},
    )
    r.raise_for_status()
    raw = r.json().get("data", {}).get("candles", [])
    bars = [{"time": int(datetime.fromisoformat(c[0]).timestamp()), "open": c[1], "high": c[2],
             "low": c[3], "close": c[4]} for c in reversed(raw)]
    return bars[-240:], "live"


@router.get("/candles")
async def candles(symbol: str = Query(...), timeframe: str = Query("15m")):
    if symbol not in BY_SYMBOL:
        raise HTTPException(400, "unknown instrument")
    if timeframe not in TF_SECONDS:
        raise HTTPException(400, "unknown timeframe")
    cache_key = f"candles:{symbol}:{timeframe}"
    cached = await cache_get(cache_key)
    if cached:
        return cached

    cat = BY_SYMBOL[symbol]["category"]
    step = TF_SECONDS[timeframe]
    try:
        if cat == "crypto" and KEYS["coingecko"]:
            bars, freshness = await candles_coingecko(symbol, step, timeframe)
            source = "coingecko"
        elif cat in ("forex", "commodity") and KEYS["twelvedata"]:
            bars, freshness = await candles_twelvedata(symbol, timeframe)
            source = "twelvedata"
        elif cat == "us" and KEYS["massive"]:
            bars, freshness = await candles_massive(symbol, timeframe)
            source = "massive"
        elif cat in ("india", "index") and KEYS["upstox"]:
            bars, freshness = await candles_upstox(symbol, timeframe)
            source = "upstox"
        else:
            raise HTTPException(404, "no live provider for this instrument")
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("candles %s %s failed: %s", symbol, timeframe, exc)
        # Graceful fallback: empty candles -> frontend renders simulated series
        return {"candles": [], "source": None, "freshness": "simulated",
                "live": False, "updatedAt": datetime.now(timezone.utc).isoformat()}

    if not bars:
        return {"candles": [], "source": source, "freshness": "simulated",
                "live": False, "updatedAt": datetime.now(timezone.utc).isoformat()}
    payload = {"candles": bars, "source": source, "freshness": freshness,
               "live": True, "updatedAt": datetime.now(timezone.utc).isoformat()}
    await cache_set(cache_key, payload, 60)
    return payload


# ── News ──────────────────────────────────────────────────────────────────


def impact_from(score, entity_count):
    magnitude = abs(score or 0)
    if magnitude >= 0.65 or entity_count >= 5:
        return "High"
    if magnitude >= 0.30 or entity_count >= 2:
        return "Medium"
    return "Low"


async def fetch_marketaux(asset_class):
    cfg = NEWS_QUERIES[asset_class]
    params = {"api_token": KEYS["marketaux"], "limit": 3, "language": "en",
              "must_have_entities": "true", "filter_entities": "true", "group_similar": "true"}
    params.update(cfg)
    r = await http().get("https://api.marketaux.com/v1/news/all", params=params)
    r.raise_for_status()
    items = []
    for raw in r.json().get("data", []):
        entities = raw.get("entities") or []
        scores = [e.get("sentiment_score") for e in entities if isinstance(e.get("sentiment_score"), (int, float))]
        score = round(sum(scores) / len(scores), 2) if scores else None
        items.append({
            "id": raw.get("uuid"), "title": raw.get("title", ""), "url": raw.get("url", ""),
            "source": raw.get("source"), "publishedAt": raw.get("published_at"),
            "sentiment": score, "impact": impact_from(score, len(entities)),
            "assetClass": asset_class,
            "symbols": sorted({e.get("symbol") for e in entities if e.get("symbol")}),
        })
    return items


@router.get("/news")
async def news(asset_class: str = Query("all")):
    if not KEYS["marketaux"]:
        raise HTTPException(404, "news provider key not configured")
    cache_key = f"news:{asset_class}"
    cached = await cache_get(cache_key)
    if cached:
        return cached
    classes = list(NEWS_QUERIES) if asset_class == "all" else [asset_class]
    classes = [c for c in classes if c in NEWS_QUERIES]
    results = await asyncio.gather(*(fetch_marketaux(c) for c in classes), return_exceptions=True)
    items = []
    for res in results:
        if isinstance(res, Exception):
            logger.warning("news fetch failed: %s", res)
        else:
            items.extend(res)
    if not items:
        # Graceful fallback: flag as not-live so the frontend shows SIMULATED
        return {"items": [], "live": False, "updatedAt": datetime.now(timezone.utc).isoformat()}
    items.sort(key=lambda x: x.get("publishedAt") or "", reverse=True)
    payload = {"items": items, "live": True, "updatedAt": datetime.now(timezone.utc).isoformat()}
    await cache_set(cache_key, payload, 300)
    return payload


# ── Economic calendar ─────────────────────────────────────────────────────


# Free, keyless PipAtlas economic-calendar endpoint (polled hourly via cache).
PIPATLAS_URL = "https://pipatlas.com/api/calendar"


@router.get("/calendar")
async def calendar(min_impact: str = Query("low", pattern="^(low|medium|high)$")):
    cached = await cache_get("calendar")
    if cached:
        payload = cached
    else:
        try:
            r = await http().get(PIPATLAS_URL, params={"v": "1"})
            r.raise_for_status()
            body = r.json()
            rows = body.get("events", [])
            if not isinstance(rows, list):
                raise ValueError("invalid PipAtlas payload")
        except Exception as exc:
            logger.warning("calendar provider unavailable: %s", exc)
            # Graceful fallback: flag as not-live so the frontend shows SIMULATED
            return {"events": [], "live": False, "updatedAt": datetime.now(timezone.utc).isoformat()}
        events = []
        for row in rows:
            events.append({
                "time": row.get("date"),
                "country": row.get("currency"),
                "event": row.get("name"),
                "impact": (row.get("impact") or "low").capitalize(),
                "estimate": row.get("forecast") or "—",
                "actual": "—",
                "previous": row.get("previous") or "—",
            })
        events.sort(key=lambda e: e.get("time") or "")
        payload = {"events": events, "live": True,
                   "stale": bool(body.get("stale")),
                   "updatedAt": body.get("updated") or datetime.now(timezone.utc).isoformat()}
        await cache_set("calendar", payload, 1800)
    if min_impact != "low":
        rank = {"Low": 1, "Medium": 2, "High": 3}
        threshold = rank[min_impact.capitalize()]
        payload = {**payload, "events": [e for e in payload["events"] if rank.get(e["impact"], 1) >= threshold]}
    return payload
