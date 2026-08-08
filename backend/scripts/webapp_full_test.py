"""Full-project webapp test (local frontend/backend + optional production)."""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

import httpx
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
ARTIFACT_DIR = ROOT / "test-artifacts"
SCREEN_DIR = ARTIFACT_DIR / "screenshots"
REPORT_PATH = ARTIFACT_DIR / "full_test_report.json"

PUBLIC_ROUTES = [
    ("/", "landing", {"contains": "Nền tảng hỗ trợ"}),
    ("/login", "login", {"exact": "Đăng nhập"}),
    ("/register", "register", {"contains": "Tạo tài khoản"}),
]

PROTECTED_ROUTES = [
    "/dashboard",
    "/dashboard/lectures",
    "/dashboard/questions",
    "/dashboard/quizzes",
    "/dashboard/analytics",
    "/dashboard/progress",
    "/dashboard/lectures/new",
]

API_PUBLIC = [
    "/health",
    "/ready",
    "/health/db",
    "/health/llm",
    "/openapi.json",
    "/docs",
]

PILOT_ACCOUNTS = [
    ("student", "pilot.student.20260722032725@example.com", "PilotTest!234"),
    ("teacher", "pilot.teacher.20260722032725@example.com", "PilotTest!234"),
]


def _safe(text: object) -> str:
    return str(text).encode("ascii", "replace").decode("ascii")


def result(name: str, ok: bool, **extra) -> dict:
    row = {"name": name, "ok": ok, **extra}
    status = "PASS" if ok else "FAIL"
    detail = extra.get("detail") or extra.get("error") or ""
    print(_safe(f"[{status}] {name}" + (f" — {detail}" if detail else "")))
    return row


def test_api(base: str, origin: str) -> list[dict]:
    rows: list[dict] = []
    client = httpx.Client(timeout=60.0, follow_redirects=True)
    for path in API_PUBLIC:
        name = f"api{path}"
        try:
            sw = time.perf_counter()
            r = client.get(base + path)
            ms = int((time.perf_counter() - sw) * 1000)
            ok = r.status_code == 200
            rows.append(result(name, ok, status=r.status_code, ms=ms, detail=r.text[:120]))
        except Exception as exc:
            rows.append(result(name, False, error=str(exc)[:200]))

    try:
        # Local FE often uses 127.0.0.1 while ALLOWED_ORIGINS lists localhost.
        candidates = [origin]
        if "127.0.0.1" in origin:
            candidates.append(origin.replace("127.0.0.1", "localhost"))
        elif "localhost" in origin:
            candidates.append(origin.replace("localhost", "127.0.0.1"))
        acao = None
        ok = False
        for candidate in candidates:
            r = client.get(f"{base}/health", headers={"Origin": candidate})
            acao = r.headers.get("access-control-allow-origin")
            if acao in (candidate, "*"):
                ok = True
                break
        rows.append(result("api/cors", ok, detail=acao or "missing"))
    except Exception as exc:
        rows.append(result("api/cors", False, error=str(exc)[:200]))

    # Auth-required endpoints should reject anonymous callers
    for path in ("/api/lectures/", "/api/quizzes/", "/api/analytics/overview", "/api/auth/me"):
        try:
            r = client.get(base + path)
            ok = r.status_code in (401, 403)
            rows.append(result(f"api/authz{path}", ok, status=r.status_code, detail=r.text[:120]))
        except Exception as exc:
            rows.append(result(f"api/authz{path}", False, error=str(exc)[:200]))

    client.close()
    return rows


def test_insforge(insforge_url: str) -> list[dict]:
    rows: list[dict] = []
    if not insforge_url:
        return [result("insforge/skipped", True, detail="INSFORGE_URL not set")]
    try:
        r = httpx.get(f"{insforge_url.rstrip('/')}/api/auth/public-config", timeout=30.0)
        rows.append(result("insforge/public-config", r.status_code == 200, status=r.status_code))
    except Exception as exc:
        rows.append(result("insforge/public-config", False, error=str(exc)[:200]))
    return rows


def test_frontend_public(fe: str) -> list[dict]:
    rows: list[dict] = []
    SCREEN_DIR.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        console_errors: list[str] = []
        page_errors: list[str] = []
        page.on("console", lambda m: console_errors.append(m.text[:200]) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)[:200]))

        for path, name, heading_spec in PUBLIC_ROUTES:
            try:
                sw = time.perf_counter()
                resp = page.goto(fe + path, wait_until="domcontentloaded", timeout=60_000)
                page.wait_for_timeout(800)
                ms = int((time.perf_counter() - sw) * 1000)
                if "exact" in heading_spec:
                    locator = page.get_by_role("heading", name=heading_spec["exact"], exact=True)
                    text = locator.first.inner_text(timeout=10_000)
                    ok = text.strip() == heading_spec["exact"]
                else:
                    text = page.get_by_role("heading").first.inner_text(timeout=10_000)
                    ok = heading_spec["contains"].lower() in text.lower()
                ok = ok and (resp is None or resp.status < 400)
                page.screenshot(path=str(SCREEN_DIR / f"public-{name}.png"), full_page=True)
                rows.append(result(f"frontend/{name}", ok, ms=ms, detail=text[:80], status=getattr(resp, "status", None)))
            except Exception as exc:
                page.screenshot(path=str(SCREEN_DIR / f"public-{name}-error.png"), full_page=True)
                rows.append(result(f"frontend/{name}", False, error=str(exc)[:200]))

        # Navigation smoke
        try:
            page.goto(fe + "/", wait_until="domcontentloaded", timeout=60_000)
            page.get_by_role("link", name="Tạo tài khoản").first.click(timeout=10_000)
            page.wait_for_url("**/register", timeout=15_000)
            rows.append(result("frontend/nav-register", "/register" in page.url, detail=page.url))
        except Exception as exc:
            rows.append(result("frontend/nav-register", False, error=str(exc)[:200]))

        try:
            page.goto(fe + "/", wait_until="domcontentloaded", timeout=60_000)
            page.get_by_role("link", name="Đăng nhập").first.click(timeout=10_000)
            page.wait_for_url("**/login", timeout=15_000)
            rows.append(result("frontend/nav-login", "/login" in page.url, detail=page.url))
        except Exception as exc:
            rows.append(result("frontend/nav-login", False, error=str(exc)[:200]))

        # Protected routes redirect anonymous users to login
        for path in PROTECTED_ROUTES:
            try:
                page.goto(fe + path, wait_until="domcontentloaded", timeout=60_000)
                page.wait_for_timeout(1200)
                ok = "/login" in page.url
                rows.append(result(f"frontend/auth-guard{path}", ok, detail=page.url))
            except Exception as exc:
                rows.append(result(f"frontend/auth-guard{path}", False, error=str(exc)[:200]))

        rows.append(
            result(
                "frontend/console-errors",
                len(console_errors) == 0,
                detail=f"{len(console_errors)} errors",
                sample=console_errors[:5],
            )
        )
        rows.append(
            result(
                "frontend/page-errors",
                len(page_errors) == 0,
                detail=f"{len(page_errors)} errors",
                sample=page_errors[:5],
            )
        )
        browser.close()
    return rows


def login_and_probe(fe: str, role: str, email: str, password: str) -> list[dict]:
    rows: list[dict] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        try:
            page.goto(fe + "/login", wait_until="domcontentloaded", timeout=60_000)
            page.get_by_role("heading", name="Đăng nhập", exact=True).wait_for(timeout=15_000)
            page.get_by_label("Email").fill(email)
            page.get_by_label("Mật khẩu").fill(password)
            page.get_by_role("button", name="Đăng nhập").click()
            page.wait_for_url("**/dashboard**", timeout=45_000)
            ok = "/dashboard" in page.url
            page.screenshot(path=str(SCREEN_DIR / f"login-{role}.png"), full_page=True)
            rows.append(result(f"auth/login-{role}", ok, detail=page.url))
            if not ok:
                browser.close()
                return rows

            # Role-aware nav probes
            links = {
                "dashboard": "/dashboard",
                "lectures": "/dashboard/lectures",
            }
            if role == "teacher":
                links.update({"questions": "/dashboard/questions", "analytics": "/dashboard/analytics"})
            else:
                links.update({"quizzes": "/dashboard/quizzes", "progress": "/dashboard/progress"})

            for name, path in links.items():
                try:
                    page.goto(fe + path, wait_until="domcontentloaded", timeout=60_000)
                    page.wait_for_timeout(1000)
                    ok_nav = path in page.url and "/login" not in page.url
                    page.screenshot(path=str(SCREEN_DIR / f"{role}-{name}.png"), full_page=True)
                    body = page.locator("body").inner_text(timeout=10_000)[:200]
                    rows.append(result(f"auth/{role}-{name}", ok_nav, detail=body.replace("\n", " ")[:120]))
                except Exception as exc:
                    rows.append(result(f"auth/{role}-{name}", False, error=str(exc)[:200]))
        except Exception as exc:
            page.screenshot(path=str(SCREEN_DIR / f"login-{role}-error.png"), full_page=True)
            rows.append(result(f"auth/login-{role}", False, error=str(exc)[:200]))
        browser.close()
    return rows


def main() -> int:
    parser = argparse.ArgumentParser(description="Full AI Class Room webapp test")
    parser.add_argument("--frontend", default=os.getenv("PLAYWRIGHT_BASE_URL", "http://127.0.0.1:3000"))
    parser.add_argument("--api", default=os.getenv("API_BASE_URL", "http://127.0.0.1:8000"))
    parser.add_argument(
        "--insforge",
        default=os.getenv("INSFORGE_URL", "https://di33vg9f.ap-southeast.insforge.app"),
    )
    parser.add_argument("--skip-auth", action="store_true", help="Skip pilot login flows")
    parser.add_argument("--production", action="store_true", help="Also test production URLs")
    args = parser.parse_args()

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    SCREEN_DIR.mkdir(parents=True, exist_ok=True)

    all_rows: list[dict] = []
    print(f"\n=== Local API: {args.api} ===")
    all_rows.extend(test_api(args.api, args.frontend.rstrip("/")))
    print(f"\n=== InsForge: {args.insforge} ===")
    all_rows.extend(test_insforge(args.insforge))
    print(f"\n=== Local Frontend: {args.frontend} ===")
    all_rows.extend(test_frontend_public(args.frontend))

    if not args.skip_auth:
        print("\n=== Pilot auth flows ===")
        for role, email, password in PILOT_ACCOUNTS:
            all_rows.extend(login_and_probe(args.frontend, role, email, password))

    if args.production:
        prod_fe = "https://ai-class-room-lac.vercel.app"
        prod_api = os.getenv(
            "PROD_API_BASE_URL",
            "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev",
        )
        print(f"\n=== Production API: {prod_api} ===")
        prod_api_rows = test_api(prod_api, prod_fe)
        for row in prod_api_rows:
            row["name"] = "prod/" + row["name"]
        all_rows.extend(prod_api_rows)
        print(f"\n=== Production Frontend: {prod_fe} ===")
        prod_fe_rows = test_frontend_public(prod_fe)
        for row in prod_fe_rows:
            row["name"] = "prod/" + row["name"]
        all_rows.extend(prod_fe_rows)
        if not args.skip_auth:
            print("\n=== Production pilot auth ===")
            for role, email, password in PILOT_ACCOUNTS:
                prod_auth = login_and_probe(prod_fe, role, email, password)
                for row in prod_auth:
                    row["name"] = "prod/" + row["name"]
                all_rows.extend(prod_auth)

    passed = sum(1 for r in all_rows if r.get("ok"))
    failed = len(all_rows) - passed
    summary = {
        "passed": passed,
        "failed": failed,
        "total": len(all_rows),
        "frontend": args.frontend,
        "api": args.api,
        "results": all_rows,
    }
    REPORT_PATH.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\n=== SUMMARY: {passed}/{len(all_rows)} passed, {failed} failed ===")
    print(f"Report: {REPORT_PATH}")
    print(f"Screenshots: {SCREEN_DIR}")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
