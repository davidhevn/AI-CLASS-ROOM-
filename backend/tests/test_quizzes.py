import pytest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

@pytest.fixture
def mock_get_supabase_admin():
    with patch("app.routers.quizzes.get_supabase_admin") as mock:
        yield mock

@pytest.fixture
def mock_get_user_from_token():
    with patch("app.routers.quizzes.get_user_from_token") as mock:
        mock_user = MagicMock()
        mock_user.id = "user-123"
        mock.return_value = mock_user
        yield mock

@pytest.fixture
def mock_get_profile():
    with patch("app.routers.quizzes.get_profile") as mock:
        mock.return_value = {"role": "teacher"}
        yield mock

# ──────────────────────────────────────────
# 1. Create a Quiz (Teacher only)
# ──────────────────────────────────────────

def test_create_quiz_success(mock_get_supabase_admin, mock_get_user_from_token, mock_get_profile):
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    # Mock lecture existence
    mock_supabase.table().select().eq().single().execute().data = {"id": "lec-1", "teacher_id": "user-123"}

    # Mock quiz insert
    mock_supabase.table().insert().execute().data = [{"id": "quiz-1"}]

    # Mock quiz_questions insert
    mock_supabase.table().insert().execute().data = [{"id": "link-1"}]

    response = client.post(
        "/api/quizzes/",
        json={
            "lecture_id": "lec-1",
            "title": "Test Quiz",
            "time_limit_minutes": 15,
            "total_questions": 2,
            "question_ids": ["q1", "q2"]
        },
        headers={"Authorization": "Bearer test_token"}
    )

    assert response.status_code == 200
    assert response.json()["success"] is True

def test_create_quiz_not_teacher(mock_get_supabase_admin, mock_get_user_from_token, mock_get_profile):
    mock_get_profile.return_value = {"role": "student"}

    response = client.post(
        "/api/quizzes/",
        json={"lecture_id": "lec-1", "title": "T", "time_limit_minutes": 15, "total_questions": 1, "question_ids": ["q1"]},
        headers={"Authorization": "Bearer test_token"}
    )

    assert response.status_code == 403

def test_create_quiz_lecture_not_found(mock_get_supabase_admin, mock_get_user_from_token, mock_get_profile):
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    mock_supabase.table().select().eq().single().execute().data = None

    response = client.post(
        "/api/quizzes/",
        json={"lecture_id": "lec-1", "title": "T", "time_limit_minutes": 15, "total_questions": 1, "question_ids": ["q1"]},
        headers={"Authorization": "Bearer test_token"}
    )

    assert response.status_code == 404

# ──────────────────────────────────────────
# 2. List Quizzes
# ──────────────────────────────────────────

def test_list_quizzes(mock_get_supabase_admin, mock_get_user_from_token):
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    mock_supabase.table().select().order().execute().data = [{"id": "quiz-1", "title": "Q1"}]

    response = client.get("/api/quizzes/", headers={"Authorization": "Bearer test_token"})

    assert response.status_code == 200

# ──────────────────────────────────────────
# 3. Start a Quiz Session
# ──────────────────────────────────────────

def test_start_quiz_success(mock_get_supabase_admin, mock_get_user_from_token):
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    mock_supabase.table().select().eq().single().execute().data = {"id": "quiz-1"}
    mock_supabase.table().insert().execute().data = [{"id": "session-1"}]
    mock_supabase.rpc().execute().data = [{"id": "q1", "content": "Q 1"}]

    response = client.post("/api/quizzes/quiz-1/start", headers={"Authorization": "Bearer test_token"})

    assert response.status_code == 200

def test_start_quiz_not_found(mock_get_supabase_admin, mock_get_user_from_token):
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    mock_supabase.table().select().eq().single().execute().data = None

    response = client.post("/api/quizzes/quiz-1/start", headers={"Authorization": "Bearer test_token"})

    assert response.status_code == 404

# ──────────────────────────────────────────
# 4. Submit and Grade Quiz
# ──────────────────────────────────────────

@patch("app.routers.quizzes.grade_quiz_submission")
@patch("app.routers.quizzes.get_settings")
def test_submit_quiz_success(mock_get_settings, mock_grade, mock_get_supabase_admin, mock_get_user_from_token):
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    mock_supabase.table().select().eq().single().execute().data = {
        "id": "session-1", "student_id": "user-123", "status": "in_progress"
    }

    mock_grade.return_value = {
        "score": 10.0,
        "total_correct": 1,
        "total_questions": 1,
        "graded_answers": [{
            "question_id": "q1",
            "student_answer": "A",
            "is_correct": True,
            "ai_feedback": "Good job"
        }]
    }

    response = client.post(
        "/api/quizzes/quiz-1/submit",
        json={
            "session_id": "session-1",
            "answers": [{"question_id": "q1", "student_answer": "A"}]
        },
        headers={"Authorization": "Bearer test_token"}
    )

    assert response.status_code == 200

# ──────────────────────────────────────────
# 5. Get Quiz Results
# ──────────────────────────────────────────

def test_get_results_success(mock_get_supabase_admin, mock_get_user_from_token):
    mock_supabase = MagicMock()
    mock_get_supabase_admin.return_value = mock_supabase

    mock_supabase.table().select().eq().eq().order().limit().execute().data = [{
        "id": "session-1", "student_id": "user-123", "quiz_id": "quiz-1", "status": "completed"
    }]

    mock_supabase.table().select().eq().execute().data = [{
        "question_id": "q1",
        "student_answer": "A",
        "is_correct": True,
        "ai_feedback": "Great",
        "questions": {"content": "What is 1+1", "type": "mcq", "correct_answer": "2"}
    }]

    response = client.get("/api/quizzes/quiz-1/results", headers={"Authorization": "Bearer test_token"})

    assert response.status_code == 200
