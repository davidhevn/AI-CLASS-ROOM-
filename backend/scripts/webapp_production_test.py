"""Production webapp test suite (webapp-testing skill pattern)."""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import httpx
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
LOG_PATH = ROOT / "debug-b2127b.log"
SESSION = "b2127b"
FE = "https://ai-class-room-lac.vercel.app"
API = "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev"
INS = "https://di33vg9f.ap-southeast.insforge.app"


def log(hypothesis_id: str, location: str, message: str, data: dict) -> None:
    # region agent log
    entry = {
        "sessionId": SESSION,
        "runId": "webapp-test",
        "hypothesisId": hypothesis_id,
        "location": location,
        "message": message,
        "data": data,
        "timestamp": int(time.time() * 1000),
    }
    with LOG_PATH.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(entry, ensure_ascii=False) + "\n")
    # endregion


def test_api() -> list[dict]:
    results = []
    client = httpx.Client(timeout=90.0)
    for path in ("/health", "/ready", "/health/db", "/health/llm", "/openapi.json"):
        name = f"api{path}"
        try:
            sw = time.perf_counter()
            r = client.get(API + path)
            ms = int((time.perf_counter() - sw) * 1000)
            ok = r.status_code == 200
            body = r.text[:160]
            log("H1", "webapp_production_test.py:test_api", name, {"ok": ok, "status": r.status_code, "ms": ms})
            results.append({"name": name, "ok": ok, "status": r.status_code, "ms": ms, "detail": body})
        except Exception as exc:
            log("H1", "webapp_production_test.py:test_api", name, {"ok": False, "error": str(exc)[:120]})
            results.append({"name": name, "ok": False, "detail": str(exc)})
    try:
        r = client.get(f"{API}/health", headers={"Origin": FE})
        ok = r.headers.get("access-control-allow-origin") == FE
        log("H2", "webapp_production_test.py:test_api", "api/cors", {"ok": ok, "acao": r.headers.get("access-control-allow-origin")})
        results.append({"name": "api/cors", "ok": ok, "detail": r.headers.get("access-control-allow-origin")})
    except Exception as exc:
        results.append({"name": "api/cors", "ok": False, "detail": str(exc)})
    try:
        r = client.get(f"{INS}/api/auth/public-config")
        ok = r.status_code == 200
        log("H3", "webapp_production_test.py:test_api", "insforge/public-config", {"ok": ok, "status": r.status_code})
        results.append({"name": "insforge/public-config", "ok": ok, "status": r.status_code})
    except Exception as exc:
        results.append({"name": "insforge/public-config", "ok": False, "detail": str(exc)})
    client.close()
    return results


def test_frontend() -> list[dict]:
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        console_errors: list[str] = []

        def on_console(msg):
            if msg.type == "error":
                console_errors.append(msg.text[:200])

        page.on("console", on_console)

        routes = [
            ("/", "landing", {"role": "heading", "name": "Nền tảng hỗ trợ", "level": 1}),
            ("/login", "login", {"role": "heading", "name": "Đăng nhập", "exact": True}),
            ("/register", "register", {"role": "heading", "name": "Tạo tài khoản", "exact": True}),
        ]
        for path, name, spec in routes:
            try:
                sw = time.perf_counter()
                # region agent log
                # Avoid flaky networkidle waits on pages that keep background requests open.
                # endregion
                page.goto(FE + path, wait_until="domcontentloaded", timeout=60000)
                ms = int((time.perf_counter() - sw) * 1000)
                locator = page.get_by_role(
                    spec["role"],
                    name=spec["name"],
                    exact=spec.get("exact", False),
                )
                if spec.get("level"):
                    locator = page.get_by_role("heading", level=spec["level"]).filter(has_text=spec["name"])
                heading = locator.first.inner_text(timeout=5000)
                ok = spec["name"].lower() in heading.lower()
                log("H4", "webapp_production_test.py:test_frontend", f"frontend/{name}", {"ok": ok, "ms": ms, "heading": heading[:80]})
                results.append({"name": f"frontend/{name}", "ok": ok, "ms": ms, "detail": heading[:80]})
            except Exception as exc:
                log("H4", "webapp_production_test.py:test_frontend", f"frontend/{name}", {"ok": False, "error": str(exc)[:120]})
                results.append({"name": f"frontend/{name}", "ok": False, "detail": str(exc)})

        try:
            page.goto(FE + "/", wait_until="domcontentloaded", timeout=60000)
            page.get_by_role("link", name="Tạo tài khoản").click(timeout=10000)
            page.wait_for_url("**/register", timeout=15000)
            ok = "/register" in page.url
            log("H5", "webapp_production_test.py:test_frontend", "frontend/nav-register", {"ok": ok, "url": page.url})
            results.append({"name": "frontend/nav-register", "ok": ok, "detail": page.url})
        except Exception as exc:
            log("H5", "webapp_production_test.py:test_frontend", "frontend/nav-register", {"ok": False, "error": str(exc)[:120]})
            results.append({"name": "frontend/nav-register", "ok": False, "detail": str(exc)})

        log("H6", "webapp_production_test.py:test_frontend", "frontend/console-errors", {"count": len(console_errors), "sample": console_errors[:3]})
        results.append({
            "name": "frontend/console-errors",
            "ok": len(console_errors) == 0,
            "detail": f"{len(console_errors)} errors",
        })
        browser.close()
    return results


def main() -> int:
    if LOG_PATH.exists():
        LOG_PATH.unlink()
    api_results = test_api()
    fe_results = test_frontend()
    all_results = api_results + fe_results
    passed = sum(1 for r in all_results if r.get("ok"))
    failed = len(all_results) - passed
    summary = {"passed": passed, "failed": failed, "total": len(all_results), "results": all_results}
    log("SUMMARY", "webapp_production_test.py:main", "test complete", summary)
    print(json.dumps(summary, indent=2, ensure_ascii=True))
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
