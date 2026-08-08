"""Runtime probe: create demo accounts and validate core flow."""
from __future__ import annotations

import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
LOG_PATH = ROOT / "debug-b2127b.log"
API = "https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev"
INS = "https://di33vg9f.ap-southeast.insforge.app"
PASS = "PilotTest!234"
TS = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
STUDENT = os.environ.get("DEMO_STUDENT_EMAIL", f"demo.student.{TS}@example.com")
TEACHER = os.environ.get("DEMO_TEACHER_EMAIL", f"demo.teacher.{TS}@example.com")
PROJECT_FILE = ROOT / ".insforge" / "project.json"


def dlog(hypothesis_id: str, message: str, data: dict) -> None:
    # region agent log
    entry = {
        "sessionId": "b2127b",
        "runId": "demo-probe",
        "hypothesisId": hypothesis_id,
        "location": "demo_runtime_probe.py",
        "message": message,
        "data": data,
        "timestamp": int(time.time() * 1000),
    }
    with LOG_PATH.open("a", encoding="utf-8") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    # endregion


def req(client: httpx.Client, method: str, url: str, **kwargs):
    try:
        res = client.request(method, url, **kwargs)
        try:
            body = res.json()
        except Exception:
            body = None
        return res.status_code, body, res.text[:300]
    except Exception as exc:
        return None, None, str(exc)


def main() -> int:
    admin = json.loads(PROJECT_FILE.read_text(encoding="utf-8"))["api_key"]
    client = httpx.Client(timeout=120.0)

    skip_register = os.environ.get("DEMO_SKIP_REGISTER", "0") == "1"
    if skip_register:
        dlog("H1", "register_demo_accounts", {"skipped": True, "student": STUDENT, "teacher": TEACHER})
    else:
        st1, _, raw1 = req(client, "POST", f"{API}/api/auth/register", json={"email": STUDENT, "password": PASS, "full_name": "Demo Student"})
        st2, _, raw2 = req(client, "POST", f"{API}/api/auth/register", json={"email": TEACHER, "password": PASS, "full_name": "Demo Teacher"})
        dlog("H1", "register_demo_accounts", {"student_status": st1, "teacher_status": st2, "student_raw": raw1[:120], "teacher_raw": raw2[:120]})

    ls, bs, _ = req(client, "POST", f"{API}/api/auth/login", json={"email": STUDENT, "password": PASS})
    lt, bt, _ = req(client, "POST", f"{API}/api/auth/login", json={"email": TEACHER, "password": PASS})
    student_token = (bs or {}).get("data", {}).get("access_token")
    teacher_token = (bt or {}).get("data", {}).get("access_token")
    dlog("H2", "login_demo_accounts", {"student_status": ls, "teacher_status": lt, "student_ok": bool(student_token), "teacher_ok": bool(teacher_token)})

    teacher_id = None
    if teacher_token:
        sm, bm, _ = req(client, "GET", f"{API}/api/auth/me", headers={"Authorization": f"Bearer {teacher_token}"})
        teacher_id = (bm or {}).get("data", {}).get("id")
        dlog("H3", "teacher_profile_lookup", {"status": sm, "teacher_id": teacher_id})

    role_status = None
    role_value = None
    if teacher_id:
        role_status, role_body, _ = req(
            client,
            "PATCH",
            f"{INS}/api/database/records/profiles?id=eq.{teacher_id}",
            headers={"Authorization": f"Bearer {admin}", "Prefer": "return=representation"},
            json={"role": "teacher"},
        )
        if isinstance(role_body, list) and role_body:
            role_value = role_body[0].get("role")
    dlog("H4", "promote_teacher_role", {"status": role_status, "role": role_value})

    lecture_status = None
    lecture_id = None
    if teacher_token:
        lecture_status, lecture_body, lecture_raw = req(
            client,
            "POST",
            f"{API}/api/lectures/",
            headers={"Authorization": f"Bearer {teacher_token}"},
            json={"title": f"Demo Lecture {TS}", "description": "Runtime probe demo lecture"},
        )
        lecture_id = (lecture_body or {}).get("data", {}).get("id") or (lecture_body or {}).get("id")
        dlog("H5", "create_demo_lecture", {"status": lecture_status, "lecture_id": lecture_id, "raw": lecture_raw[:160]})

    ok = bool(student_token and teacher_token and role_value == "teacher" and lecture_id)
    dlog("SUMMARY", "demo_probe_summary", {"ok": ok, "student": STUDENT, "teacher": TEACHER, "lecture_id": lecture_id})
    print(json.dumps({"ok": ok, "student": STUDENT, "teacher": TEACHER, "lecture_id": lecture_id}, ensure_ascii=True))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
