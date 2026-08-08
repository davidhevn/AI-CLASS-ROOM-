#!/usr/bin/env python3
"""Append production uptime probe samples for the NCKH 30-day gate.

Designed to run locally via Task Scheduler / cron, or as a GitHub Action.
Does not invent availability — it only records HTTP checks.

Example (Windows Task Scheduler, every 15 minutes):
  python scripts/uptime_probe.py
"""

from __future__ import annotations

import argparse
import csv
import json
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

DEFAULT_TARGETS = [
    ("frontend", "https://ai-class-room-lac.vercel.app/"),
    ("api_health", "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/health"),
    ("api_ready", "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev/ready"),
]

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_LOG = ROOT / "backend" / "evaluation" / "uptime_log.csv"
DEFAULT_SUMMARY = ROOT / "backend" / "evaluation" / "uptime_summary.json"


def probe(url: str, timeout: float) -> tuple[bool, int, int, str]:
    started = time.perf_counter()
    try:
        req = urllib.request.Request(url, method="GET", headers={"User-Agent": "ai-classroom-uptime/1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = getattr(resp, "status", 200)
            ok = 200 <= int(status) < 400
            ms = int((time.perf_counter() - started) * 1000)
            return ok, int(status), ms, ""
    except urllib.error.HTTPError as exc:
        ms = int((time.perf_counter() - started) * 1000)
        return False, int(exc.code), ms, str(exc.reason)[:120]
    except Exception as exc:  # noqa: BLE001
        ms = int((time.perf_counter() - started) * 1000)
        return False, 0, ms, str(exc)[:120]


def ensure_log(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        with path.open("w", encoding="utf-8", newline="") as fh:
            writer = csv.writer(fh)
            writer.writerow(["timestamp_utc", "target", "url", "ok", "status", "latency_ms", "error"])


def summarize(path: Path) -> dict:
    if not path.exists():
        return {
            "samples": 0,
            "uptime_percent": None,
            "target_percent": 95,
            "achieved": False,
            "window_note": "No samples yet",
        }
    rows = list(csv.DictReader(path.open(encoding="utf-8")))
    if not rows:
        return {
            "samples": 0,
            "uptime_percent": None,
            "target_percent": 95,
            "achieved": False,
            "window_note": "Empty log",
        }
    ok_count = sum(1 for row in rows if row.get("ok") == "1")
    uptime = round(ok_count / len(rows) * 100, 2)
    first_ts = rows[0].get("timestamp_utc")
    last_ts = rows[-1].get("timestamp_utc")
    return {
        "samples": len(rows),
        "ok_samples": ok_count,
        "uptime_percent": uptime,
        "target_percent": 95,
        "achieved": uptime >= 95 and len(rows) >= 96,  # ~1 day at 15-min interval minimum signal
        "first_sample_utc": first_ts,
        "last_sample_utc": last_ts,
        "window_note": "achieved requires >=95% and enough samples; 30-day claim needs ~30d of probes",
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--log", type=Path, default=DEFAULT_LOG)
    parser.add_argument("--summary", type=Path, default=DEFAULT_SUMMARY)
    parser.add_argument("--timeout", type=float, default=45.0)
    args = parser.parse_args()

    ensure_log(args.log)
    now = datetime.now(timezone.utc).isoformat()
    with args.log.open("a", encoding="utf-8", newline="") as fh:
        writer = csv.writer(fh)
        for name, url in DEFAULT_TARGETS:
            ok, status, ms, err = probe(url, args.timeout)
            writer.writerow([now, name, url, "1" if ok else "0", status, ms, err])
            print(f"{name}: ok={ok} status={status} {ms}ms {err}")

    summary = summarize(args.log)
    args.summary.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
