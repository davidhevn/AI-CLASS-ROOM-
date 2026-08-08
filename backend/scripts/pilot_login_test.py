"""Playwright login smoke for verified pilot accounts (production)."""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
LOG_PATH = ROOT / "debug-b2127b.log"
FE = "https://ai-class-room-lac.vercel.app"
ACCOUNTS = [
    ("student", "pilot.student.20260722032725@example.com", "PilotTest!234"),
    ("teacher", "pilot.teacher.20260722032725@example.com", "PilotTest!234"),
]


def log(hypothesis_id: str, location: str, message: str, data: dict) -> None:
    # region agent log
    entry = {
        "sessionId": "b2127b",
        "runId": "login-e2e",
        "hypothesisId": hypothesis_id,
        "location": location,
        "message": message,
        "data": data,
        "timestamp": int(time.time() * 1000),
    }
    with LOG_PATH.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(entry, ensure_ascii=False) + "\n")
    # endregion


def login_flow(role: str, email: str, password: str) -> dict:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        errors: list[str] = []
        page.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
        try:
            # region agent log
            # networkidle can hang on pages with long-lived requests; use domcontentloaded + explicit UI check.
            # endregion
            page.goto(f"{FE}/login", wait_until="domcontentloaded", timeout=60000)
            page.get_by_role("heading", name="Đăng nhập", exact=True).wait_for(timeout=15000)
            log("H1", "pilot_login_test.py", f"{role}/goto", {"url": page.url, "ready": True})
            page.get_by_label("Email").fill(email)
            page.get_by_label("Mật khẩu").fill(password)
            page.get_by_role("button", name="Đăng nhập").click()
            page.wait_for_url("**/dashboard**", timeout=45000)
            ok = "/dashboard" in page.url
            log(
                "H2",
                "pilot_login_test.py",
                f"{role}/after-login",
                {"ok": ok, "url": page.url, "consoleErrors": errors[:5]},
            )
            browser.close()
            return {"role": role, "ok": ok, "url": page.url, "errors": errors[:5]}
        except Exception as exc:
            log(
                "H2",
                "pilot_login_test.py",
                f"{role}/fail",
                {"error": str(exc)[:200], "url": page.url, "consoleErrors": errors[:5]},
            )
            browser.close()
            return {"role": role, "ok": False, "url": page.url, "error": str(exc), "errors": errors[:5]}


def main() -> int:
    results = [login_flow(*acc) for acc in ACCOUNTS]
    passed = sum(1 for r in results if r.get("ok"))
    summary = {"passed": passed, "failed": len(results) - passed, "results": results}
    log("SUMMARY", "pilot_login_test.py", "done", summary)
    print(json.dumps(summary, indent=2, ensure_ascii=True))
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())
