import json
import math
from pathlib import Path
import pandas as pd
import numpy as np

OUT_ROOT = Path("d:/KOLADILIP K/PI/app/frontend/public/data/history")
OUT_ROOT.mkdir(parents=True, exist_ok=True)

CHUNK_SIZE = 140000

manifest = {}


def write_series(sym_display, sym_slug, tf, rows, has_volume=True, from_str="", to_str=""):
    """
    rows: list of compact tuples [time, open, high, low, close] or [time, open, high, low, close, volume]
    Splits into <= CHUNK_SIZE chunks so every JSON file is small (~<=6 MB) and loads fast in parallel.
    """
    sym_dir = OUT_ROOT / sym_slug
    sym_dir.mkdir(parents=True, exist_ok=True)

    total = len(rows)
    files = []
    if total <= CHUNK_SIZE:
        fname = f"{sym_slug}/{tf}.json"
        out_path = OUT_ROOT / fname
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(rows, f, separators=(",", ":"))
        files.append(fname)
    else:
        n_chunks = math.ceil(total / CHUNK_SIZE)
        for idx in range(n_chunks):
            chunk = rows[idx * CHUNK_SIZE : (idx + 1) * CHUNK_SIZE]
            fname = f"{sym_slug}/{tf}_{idx}.json"
            out_path = OUT_ROOT / fname
            with open(out_path, "w", encoding="utf-8") as f:
                json.dump(chunk, f, separators=(",", ":"))
            files.append(fname)

    if sym_display not in manifest:
        manifest[sym_display] = {"hasVolume": has_volume, "timeframes": {}}

    manifest[sym_display]["timeframes"][tf] = {
        "files": files,
        "bars": total,
        "from": from_str,
        "to": to_str,
    }
    print(f"  [{sym_display}] {tf}: {total:,} bars ({from_str} -> {to_str}) across {len(files)} file(s)")


def df_to_rows(df, is_daily=False, include_volume=True, price_dec=2):
    df = df.dropna(subset=["open", "high", "low", "close"]).copy()
    if is_daily:
        df["t_key"] = df["ts"].dt.strftime("%Y-%m-%d")
        df = df.drop_duplicates(subset=["t_key"], keep="last").sort_values("t_key")
        times = df["t_key"].tolist()
        from_str = times[0] if times else ""
        to_str = times[-1] if times else ""
    else:
        df["t_key"] = ((df["ts"] - pd.Timestamp("1970-01-01", tz="UTC")) // pd.Timedelta(seconds=1)).astype("int64")
        df = df.drop_duplicates(subset=["t_key"], keep="last").sort_values("t_key")
        times = df["t_key"].tolist()
        from_str = df["ts"].iloc[0].strftime("%Y-%m-%d %H:%M") if len(df) else ""
        to_str = df["ts"].iloc[-1].strftime("%Y-%m-%d %H:%M") if len(df) else ""

    opens = np.round(df["open"].values, price_dec).tolist()
    highs = np.round(df["high"].values, price_dec).tolist()
    lows = np.round(df["low"].values, price_dec).tolist()
    closes = np.round(df["close"].values, price_dec).tolist()

    if include_volume and "volume" in df.columns:
        vols = np.round(df["volume"].fillna(0).values, 4).tolist()
        rows = [[t, o, h, l, c, v] for t, o, h, l, c, v in zip(times, opens, highs, lows, closes, vols)]
    else:
        rows = [[t, o, h, l, c] for t, o, h, l, c in zip(times, opens, highs, lows, closes)]

    return rows, from_str, to_str


def build_nifty50():
    print("\n=== Building NIFTY 50 (5+ Years, All 7 Timeframes, No Volume) ===")
    csv_dir = Path("D:/KOLADILIP K/PI/Csv")
    sources = [
        ("1D", csv_dir / "NIFTY50_1d_2021_2026.csv", True),
        ("4H", csv_dir / "NIFTY50_4h_2021_2026.csv", False),
        ("1H", csv_dir / "NIFTY50_Index_1H.csv", False),
        ("30m", csv_dir / "NIFTY50_30m_2021_2026.csv", False),
        ("15m", csv_dir / "NIFTY50_15m_2021_2026.csv", False),
        ("5m", csv_dir / "NIFTY50_Index_5m.csv", False),
        ("1m", csv_dir / "NIFTY50_1min_2021_2026.csv", False),
    ]

    for tf, p, is_daily in sources:
        if not p.exists():
            print(f"  MISSING NIFTY {tf}: {p}")
            continue
        df = pd.read_csv(p, usecols=lambda c: c.strip().lower() in ["timestamp", "time", "date", "open", "high", "low", "close"])
        df.columns = [c.strip().lower() for c in df.columns]
        tcol = "timestamp" if "timestamp" in df.columns else ("time" if "time" in df.columns else "date")
        # Keep NSE IST wall-clock time as UTC epoch so Lightweight Charts shows 09:15-15:30 everywhere
        df["ts"] = pd.to_datetime(df[tcol], utc=True)
        for col in ["open", "high", "low", "close"]:
            df[col] = pd.to_numeric(df[col], errors="coerce")
        rows, f_str, t_str = df_to_rows(df, is_daily=is_daily, include_volume=False, price_dec=2)
        write_series("NIFTY 50", "nifty50", tf, rows, has_volume=False, from_str=f_str, to_str=t_str)


def resample_ohlcv(df, rule):
    r = (
        df.set_index("ts")
        .resample(rule)
        .agg({"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"})
        .dropna()
        .reset_index()
    )
    return r


def build_crypto(sym_display, sym_slug, csv_15m_path, parquet_m1_path, price_dec=2):
    print(f"\n=== Building {sym_display} (5 Years, All 7 Timeframes) ===")
    if csv_15m_path.exists():
        df15 = pd.read_csv(csv_15m_path)
        df15.columns = [c.strip().lower() for c in df15.columns]
        tcol = "timestamp" if "timestamp" in df15.columns else "datetime"
        df15["ts"] = pd.to_datetime(df15[tcol], utc=True)
        df15 = df15.sort_values("ts")

        for tf, rule, is_daily in [
            ("1D", "1D", True),
            ("4H", "4h", False),
            ("1H", "1h", False),
            ("30m", "30min", False),
            ("15m", None, False),
        ]:
            sub = df15 if rule is None else resample_ohlcv(df15, rule)
            rows, f_str, t_str = df_to_rows(sub, is_daily=is_daily, include_volume=True, price_dec=price_dec)
            write_series(sym_display, sym_slug, tf, rows, has_volume=True, from_str=f_str, to_str=t_str)

    if parquet_m1_path.exists():
        df1 = pd.read_parquet(parquet_m1_path, columns=["datetime_utc", "open", "high", "low", "close", "volume"])
        df1["ts"] = pd.to_datetime(df1["datetime_utc"], utc=True)
        df1 = df1.drop(columns=["datetime_utc"]).sort_values("ts")

        # 5m covers ALL 5 years (~515k bars)
        df5 = resample_ohlcv(df1, "5min")
        rows5, f5, t5 = df_to_rows(df5, is_daily=False, include_volume=True, price_dec=price_dec)
        write_series(sym_display, sym_slug, "5m", rows5, has_volume=True, from_str=f5, to_str=t5)

        # 1m: Keep latest 650,000 1-minute bars (~1.25 years of 24/7 tick bars) to stay smooth in browser
        df1_recent = df1.iloc[-650000:].copy()
        rows1, f1, t1 = df_to_rows(df1_recent, is_daily=False, include_volume=True, price_dec=price_dec)
        write_series(sym_display, sym_slug, "1m", rows1, has_volume=True, from_str=f1, to_str=t1)


def build_gold_and_silver():
    print("\n=== Building Gold (XAU/USD) & Silver (XAG/USD) (Full Multi-Year M1..1D) ===")
    m1_csv = Path("D:/KOLADILIP K/Internship/Gold_Silver_M1_2Year_UTC_Asia_NY_MO_Labeled.csv")
    xau_3y_csv = Path("D:/KOLADILIP K/Internship/XAUUSD_M15_3years.csv")

    # Read 1-minute Gold + Silver once using pandas chunking
    use_cols = ["timestamp_epoch_seconds", "symbol", "bid_open", "bid_high", "bid_low", "bid_close", "volume"]
    chunks_xau = []
    chunks_xag = []
    for chunk in pd.read_csv(m1_csv, usecols=use_cols, chunksize=250000):
        chunks_xau.append(chunk[chunk["symbol"] == "XAUUSD"])
        chunks_xag.append(chunk[chunk["symbol"] == "XAGUSD"])

    df_xau_m1 = pd.concat(chunks_xau, ignore_index=True)
    df_xag_m1 = pd.concat(chunks_xag, ignore_index=True)

    for df in (df_xau_m1, df_xag_m1):
        df["ts"] = pd.to_datetime(df["timestamp_epoch_seconds"], unit="s", utc=True)
        df.rename(
            columns={"bid_open": "open", "bid_high": "high", "bid_low": "low", "bid_close": "close"},
            inplace=True,
        )
        df.sort_values("ts", inplace=True)

    # Gold: prepend earlier 2023-10-16 .. 2024-10-15 from XAUUSD_M15_3years.csv for 15m..1D
    df_xau_m15_from_m1 = resample_ohlcv(df_xau_m1, "15min")
    if xau_3y_csv.exists():
        df_xau_early = pd.read_csv(xau_3y_csv)
        df_xau_early.columns = [c.strip().lower() for c in df_xau_early.columns]
        tcol = "datetime" if "datetime" in df_xau_early.columns else "timestamp"
        df_xau_early["ts"] = pd.to_datetime(df_xau_early[tcol], utc=True)
        cutoff = df_xau_m15_from_m1["ts"].min()
        df_xau_early = df_xau_early[df_xau_early["ts"] < cutoff][["ts", "open", "high", "low", "close", "volume"]]
        df_xau_15_full = pd.concat([df_xau_early, df_xau_m15_from_m1], ignore_index=True).sort_values("ts")
    else:
        df_xau_15_full = df_xau_m15_from_m1

    for tf, rule, is_daily in [("1D", "1D", True), ("4H", "4h", False), ("1H", "1h", False), ("30m", "30min", False), ("15m", None, False)]:
        sub = df_xau_15_full if rule is None else resample_ohlcv(df_xau_15_full, rule)
        rows, f_str, t_str = df_to_rows(sub, is_daily=is_daily, include_volume=True, price_dec=2)
        write_series("XAU/USD", "xauusd", tf, rows, has_volume=True, from_str=f_str, to_str=t_str)

    # Gold 5m & 1m from M1
    df_xau_5m = resample_ohlcv(df_xau_m1, "5min")
    r5, f5, t5 = df_to_rows(df_xau_5m, is_daily=False, include_volume=True, price_dec=2)
    write_series("XAU/USD", "xauusd", "5m", r5, has_volume=True, from_str=f5, to_str=t5)
    r1, f1, t1 = df_to_rows(df_xau_m1, is_daily=False, include_volume=True, price_dec=2)
    write_series("XAU/USD", "xauusd", "1m", r1, has_volume=True, from_str=f1, to_str=t1)

    # Silver ALL 7 timeframes from real Dukascopy M1 (708k bars!)
    for tf, rule, is_daily in [
        ("1D", "1D", True),
        ("4H", "4h", False),
        ("1H", "1h", False),
        ("30m", "30min", False),
        ("15m", "15min", False),
        ("5m", "5min", False),
        ("1m", None, False),
    ]:
        sub = df_xag_m1 if rule is None else resample_ohlcv(df_xag_m1, rule)
        rows, f_str, t_str = df_to_rows(sub, is_daily=is_daily, include_volume=True, price_dec=3)
        write_series("XAG/USD", "xagusd", tf, rows, has_volume=True, from_str=f_str, to_str=t_str)


def main():
    build_nifty50()
    build_gold_and_silver()
    build_crypto(
        "BTC/USD",
        "btcusd",
        Path("D:/KOLADILIP K/Internship/slhl/data/raw/BTCUSD_15m.csv"),
        Path("D:/KOLADILIP K/Internship/BTCUSD_Submission/BTCUSD_Submission/16_Datasets/btcusd_m1.parquet"),
        price_dec=2,
    )
    build_crypto(
        "ETH/USD",
        "ethusd",
        Path("D:/KOLADILIP K/Internship/slhl/data/raw/ETHUSD_15m.csv"),
        Path("D:/KOLADILIP K/Internship/ETHUSD_Submission/ETHUSD_Submission/16_Datasets/ethusd_m1.parquet"),
        price_dec=2,
    )

    manifest_path = OUT_ROOT / "manifest.json"
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print(f"\nSaved manifest to {manifest_path}")


if __name__ == "__main__":
    main()
