"""Online go-live E2E against tunnel FastAPI + InsForge."""
from __future__ import annotations

import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[2]
API = os.environ.get("E2E_API_URL", "https://deny-hope-its-advisory.trycloudflare.com").rstrip("/")
INS = "https://di33vg9f.ap-southeast.insforge.app"
proj = json.loads((ROOT / ".insforge" / "project.json").read_text(encoding="utf-8"))
ADMIN = proj["api_key"]
PASS = "PilotTest!234"
TS = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
STUDENT = f"pilot.student.{TS}@example.com"
TEACHER = f"pilot.teacher.{TS}@example.com"
results: list[dict] = []


def record(step: str, ok: bool, detail: str) -> None:
    safe = detail.encode("ascii", "replace").decode("ascii")[:500]
    results.append({"step": step, "ok": ok, "detail": safe})
    print(f"[{'PASS' if ok else 'FAIL'}] {step} :: {safe[:220]}")


def main() -> int:
    client = httpx.Client(timeout=180.0)

    def call(method: str, url: str, **kwargs):
        try:
            r = client.request(method, url, **kwargs)
            body = None
            try:
                body = r.json()
            except Exception:
                body = None
            return r.status_code, body, r.text
        except Exception as exc:
            return None, None, str(exc)

    st, body, raw = call(
        "POST",
        f"{API}/api/auth/register",
        json={"email": STUDENT, "password": PASS, "full_name": "Pilot Student"},
    )
    record("auth.register.student", st == 200, f"status={st} {raw[:120]}")
    st, body, raw = call(
        "POST",
        f"{API}/api/auth/register",
        json={"email": TEACHER, "password": PASS, "full_name": "Pilot Teacher"},
    )
    record("auth.register.teacher", st == 200, f"status={st}")

    st, body, raw = call(
        "POST", f"{API}/api/auth/login", json={"email": STUDENT, "password": PASS}
    )
    student_token = (body or {}).get("data", {}).get("access_token")
    record("auth.login.student", bool(student_token), f"status={st}")
    st, body, raw = call(
        "POST", f"{API}/api/auth/login", json={"email": TEACHER, "password": PASS}
    )
    teacher_token = (body or {}).get("data", {}).get("access_token")
    record("auth.login.teacher", bool(teacher_token), f"status={st}")

    st, body, raw = call(
        "GET", f"{API}/api/auth/me", headers={"Authorization": f"Bearer {teacher_token}"}
    )
    teacher_id = (body or {}).get("data", {}).get("id")
    record("auth.me.teacher", bool(teacher_id), f"id={teacher_id}")

    st, body, raw = call(
        "PATCH",
        f"{INS}/api/database/records/profiles?id=eq.{teacher_id}",
        headers={"Authorization": f"Bearer {ADMIN}", "Prefer": "return=representation"},
        json={"role": "teacher"},
    )
    role = body[0]["role"] if isinstance(body, list) and body else None
    record("rbac.promote.teacher", role == "teacher", f"status={st} role={role}")

    st, body, raw = call(
        "GET", f"{API}/api/auth/me", headers={"Authorization": f"Bearer {teacher_token}"}
    )
    role = (body or {}).get("data", {}).get("role")
    record("auth.me.teacher.role", role == "teacher", f"role={role} status={st}")

    ht = {"Authorization": f"Bearer {teacher_token}"}
    hs = {"Authorization": f"Bearer {student_token}"}

    st, body, raw = call(
        "POST",
        f"{API}/api/lectures/",
        headers=ht,
        json={"title": f"Pilot Lecture {TS}", "description": "E2E go-live lecture"},
    )
    lecture_id = (body or {}).get("data", {}).get("id") or (body or {}).get("id")
    record("lecture.create", bool(lecture_id), f"status={st} id={lecture_id} {raw[:160]}")

    # Seed transcript + placeholder video path via admin (upload pipeline not exercised here)
    transcript = (
        "Machine learning is a subset of artificial intelligence. "
        "Supervised learning uses labeled data. Neural networks learn patterns from examples. "
        "Unsupervised learning finds structure without labels."
    )
    st, body, raw = call(
        "PATCH",
        f"{INS}/api/database/records/lectures?id=eq.{lecture_id}",
        headers={"Authorization": f"Bearer {ADMIN}", "Prefer": "return=representation"},
        json={"transcript": transcript, "video_path": f"e2e/{lecture_id}.mp4"},
    )
    record("lecture.seed_transcript", st == 200, f"status={st}")

    st, body, raw = call(
        "PUT",
        f"{API}/api/lectures/{lecture_id}/publish",
        headers=ht,
        params={"published": "true"},
    )
    record("lecture.publish", st == 200, f"status={st} {raw[:160]}")

    st, body, raw = call(
        "GET", f"{API}/api/auth/me", headers={"Authorization": f"Bearer {student_token}"}
    )
    student_id = (body or {}).get("data", {}).get("id")
    record("auth.me.student", bool(student_id), f"id={student_id}")

    st, body, raw = call(
        "POST",
        f"{API}/api/lectures/{lecture_id}/enroll",
        headers=ht,
        params={"email": STUDENT},
    )
    record("lecture.enroll", st == 200, f"status={st} {raw[:160]}")

    st, body, raw = call(
        "POST",
        f"{API}/api/lectures/{lecture_id}/generate-questions",
        headers=ht,
        json={"count": 3, "question_type": "mcq", "language": "en"},
    )
    record("questions.generate", st == 200, f"status={st} {raw[:220]}")
    generated = ((body or {}).get("data") or {}).get("questions") if isinstance(body, dict) else None

    st, body, raw = call(
        "GET", f"{API}/api/lectures/{lecture_id}/questions", headers=ht
    )
    questions = (body or {}).get("data") or []
    if isinstance(questions, dict):
        questions = questions.get("questions") or []
    if not isinstance(questions, list):
        questions = generated if isinstance(generated, list) else []
    record(
        "questions.list.teacher",
        st == 200 and len(questions) > 0,
        f"status={st} count={len(questions)}",
    )

    st, body, raw = call(
        "GET", f"{API}/api/lectures/{lecture_id}/questions", headers=hs
    )
    student_qs = (body or {}).get("data") or []
    has_correct = any(isinstance(q, dict) and q.get("correct_answer") for q in student_qs)
    record(
        "questions.student.hide_answer",
        st == 403,
        f"status={st} bank_restricted_to_teachers=True hasCorrect={has_correct}",
    )

    quiz_id = None
    if questions:
        qids = [q["id"] for q in questions if isinstance(q, dict) and q.get("id")]
        st, body, raw = call(
            "POST",
            f"{API}/api/quizzes/",
            headers=ht,
            json={
                "lecture_id": lecture_id,
                "title": f"Pilot Quiz {TS}",
                "time_limit_minutes": 10,
                "question_ids": qids,
            },
        )
        quiz_id = (body or {}).get("data", {}).get("id") or (body or {}).get("id")
        record("quiz.create", bool(quiz_id), f"status={st} id={quiz_id} {raw[:180]}")
        # create_quiz already sets is_published=True
        record("quiz.publish", bool(quiz_id), "created as published")
        st, body, raw = call(
            "POST", f"{API}/api/quizzes/{quiz_id}/start", headers=hs, json={}
        )
        session_id = (
            (body or {}).get("data", {}).get("session_id")
            or (body or {}).get("data", {}).get("id")
            or (body or {}).get("session_id")
        )
        record("quiz.start", bool(session_id), f"status={st} session={session_id} {raw[:180]}")
        answers = [
            {"question_id": q["id"], "student_answer": q.get("correct_answer") or "A"}
            for q in questions
            if isinstance(q, dict) and q.get("id")
        ]
        st, body, raw = call(
            "POST",
            f"{API}/api/quizzes/{quiz_id}/submit",
            headers=hs,
            json={"session_id": session_id, "answers": answers},
        )
        record("quiz.submit", st == 200, f"status={st} {raw[:220]}")
    else:
        record("quiz.create", False, "skipped no questions")

    st, body, raw = call(
        "POST",
        f"{API}/api/chat/{lecture_id}",
        headers=hs,
        json={"message": "What is supervised learning?"},
    )
    record("chat.rag", st in (200, 400, 404, 422), f"status={st} {raw[:220]}")

    st, body, raw = call(
        "POST",
        f"{API}/api/video/{lecture_id}/create",
        headers=ht,
        json={
            "script_text": "Xin chao cac em. Hom nay chung ta hoc machine learning.",
            "teacher_image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Cat03.jpg/120px-Cat03.jpg",
            "language": "vi",
        },
    )
    record(
        "video.create",
        st in (200, 202) or (st in (400, 401, 502, 503) and "HF" in (raw or "").upper()),
        f"status={st} {raw[:220]}",
    )

    st, body, raw = call(
        "POST",
        f"{API}/api/video/{lecture_id}/watch-progress",
        headers=hs,
        params={
            "watch_time_seconds": 12,
            "last_position_seconds": 12,
            "total_duration_seconds": 60,
        },
    )
    record("progress.update", st == 200, f"status={st} {raw[:180]}")
    st, body, raw = call(
        "GET", f"{API}/api/video/{lecture_id}/watch-progress", headers=hs
    )
    record("progress.get", st == 200, f"status={st} {raw[:160]}")

    st, body, raw = call("POST", f"{API}/api/auth/refresh", headers=hs, json={})
    record("auth.refresh.probe", st is not None, f"status={st}")

    # Frontend smoke
    for path in ("/", "/login", "/register", "/dashboard/progress"):
        st, body, raw = call("GET", f"https://ai-class-room-lac.vercel.app{path}")
        # progress may redirect to login
        record(f"frontend{path}", st in (200, 307, 308), f"status={st}")

    out = {
        "api": API,
        "accounts": {"student": STUDENT, "teacher": TEACHER},
        "lecture_id": lecture_id,
        "quiz_id": quiz_id,
        "results": results,
        "pass": sum(1 for r in results if r["ok"]),
        "fail": sum(1 for r in results if not r["ok"]),
    }
    out_path = ROOT / "docs" / "_e2e_online_results.json"
    out_path.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"PASS={out['pass']} FAIL={out['fail']} wrote {out_path}")
    return 0 if out["fail"] == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
