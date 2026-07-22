"""Regression tests for public-pilot authorization and abuse controls."""

from unittest.mock import patch

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.middleware.rate_limit import check_rate_limit
from app.routers.video import validate_public_image_url
from app.utils.auth_helpers import require_lecture_access, require_quiz_access


class Query:
    def __init__(self, rows):
        self.rows = list(rows)
        self.filters = []
        self.single_row = False

    def select(self, *_args, **_kwargs):
        return self

    def eq(self, field, value):
        self.filters.append((field, value))
        return self

    def limit(self, _value):
        return self

    def single(self):
        self.single_row = True
        return self

    def execute(self):
        rows = [
            row for row in self.rows if all(row.get(field) == value for field, value in self.filters)
        ]
        data = rows[0] if self.single_row and rows else (None if self.single_row else rows)
        return type("Result", (), {"data": data})()


class FakeSupabase:
    def __init__(self, tables):
        self.tables = tables

    def table(self, name):
        return Query(self.tables.get(name, []))


def test_student_requires_published_enrollment():
    client = FakeSupabase(
        {
            "lectures": [
                {
                    "id": "lecture-1",
                    "teacher_id": "teacher-1",
                    "is_published": True,
                    "embedding_status": "done",
                }
            ],
            "lecture_enrollments": [{"lecture_id": "lecture-1", "student_id": "student-1"}],
        }
    )

    lecture = require_lecture_access(
        "lecture-1", "student-1", {"role": "student"}, client
    )
    assert lecture["id"] == "lecture-1"


def test_student_without_enrollment_is_denied():
    client = FakeSupabase(
        {
            "lectures": [
                {
                    "id": "lecture-1",
                    "teacher_id": "teacher-1",
                    "is_published": True,
                }
            ]
        }
    )

    with pytest.raises(HTTPException) as error:
        require_lecture_access("lecture-1", "student-1", {"role": "student"}, client)
    assert error.value.status_code == 403


def test_unpublished_quiz_is_denied_to_student():
    client = FakeSupabase(
        {
            "quizzes": [
                {"id": "quiz-1", "lecture_id": "lecture-1", "is_published": False}
            ],
            "lectures": [
                {
                    "id": "lecture-1",
                    "teacher_id": "teacher-1",
                    "is_published": True,
                }
            ],
            "lecture_enrollments": [{"lecture_id": "lecture-1", "student_id": "student-1"}],
        }
    )

    with pytest.raises(HTTPException) as error:
        require_quiz_access("quiz-1", "student-1", {"role": "student"}, client)
    assert error.value.status_code == 403


def test_private_image_target_is_rejected():
    with patch("app.routers.video.socket.getaddrinfo") as resolver:
        resolver.return_value = [(2, 1, 6, "", ("127.0.0.1", 443))]
        with pytest.raises(HTTPException) as error:
            validate_public_image_url("https://example.test/photo.jpg")
    assert error.value.status_code == 400


@pytest.mark.asyncio
async def test_rate_limiter_records_multiple_requests_without_corrupting_state():
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/api/test",
        "headers": [],
        "client": ("203.0.113.10", 1234),
    }
    request = Request(scope)
    if hasattr(check_rate_limit, "counters"):
        check_rate_limit.counters.clear()
    assert await check_rate_limit(request, "read")
    assert await check_rate_limit(request, "read")
