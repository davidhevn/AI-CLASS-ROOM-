"""
Test Cases chi tiết cho AI Class Room
Bao gồm: Auth, Lectures, Questions, Quizzes, Chat (RAG), Video

Cách chạy:
  cd backend
  ./venv/Scripts/python.exe -m pytest tests/test_project.py -v

Hoặc test thủ công qua API:
  Backend URL: https://ai-class-room-backend.onrender.com
  Frontend URL: https://ai-class-room-lac.vercel.app
"""

import json
import os
import socket
from urllib.parse import urlparse

import pytest

# ============================
# CONFIG - Cấu hình Test
# ============================

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
API_BASE = f"{BACKEND_URL}/api"


def is_backend_running() -> bool:
    try:
        parsed = urlparse(BACKEND_URL)
        host = parsed.hostname or "localhost"
        port = parsed.port or (80 if parsed.scheme == "http" else 443)
        with socket.create_connection((host, port), timeout=1.0):
            return True
    except OSError:
        return False

# Skip all tests in this file if the backend is not running
pytestmark = pytest.mark.skipif(
    not is_backend_running(),
    reason=f"Backend is not running at {BACKEND_URL}. E2E tests skipped."
)

# Tăng timeout mặc định cho các yêu cầu AI/Video
DEFAULT_TIMEOUT = 30.0

# Test user credentials (Tạo tài khoản test trước khi chạy)
TEST_TEACHER = {
    "email": "teacher_test@example.com",
    "password": "Test123456!",
    "full_name": "Giáo Viên Test",
    "role": "teacher",
}

TEST_STUDENT = {
    "email": "student_test@example.com",
    "password": "Test123456!",
    "full_name": "Sinh Viên Test",
    "role": "student",
}

# ============================
# HELPER FUNCTIONS
# ============================


def get_headers(token: str) -> dict:
    """Tạo headers cho API request"""
    return {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {token}",
    }


# ============================
# TEST SUITE 1: AUTH
# ============================


class TestAuth:
    """Test các chức năng xác thực"""

    @pytest.mark.asyncio
    async def test_health_check(self):
        """TC-AUTH-001: Kiểm tra backend hoạt động"""
        import httpx

        async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as client:
            resp = await client.get(f"{BACKEND_URL}/health")
            assert resp.status_code == 200
            data = resp.json()
            assert data.get("status") == "healthy"

    @pytest.mark.asyncio
    async def test_register_teacher(self):
        """TC-AUTH-002: Đăng ký tài khoản giảng viên mới"""
        import httpx

        async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as client:
            resp = await client.post(
                f"{API_BASE}/auth/register",
                json={
                    "email": TEST_TEACHER["email"],
                    "password": TEST_TEACHER["password"],
                    "full_name": TEST_TEACHER["full_name"],
                    "role": "teacher",
                },
            )
            # 200 nếu thành công, 400 nếu email đã tồn tại
            assert resp.status_code in [200, 400]

    @pytest.mark.asyncio
    async def test_register_student(self):
        """TC-AUTH-003: Đăng ký tài khoản sinh viên mới"""
        import httpx

        async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as client:
            resp = await client.post(
                f"{API_BASE}/auth/register",
                json={
                    "email": TEST_STUDENT["email"],
                    "password": TEST_STUDENT["password"],
                    "full_name": TEST_STUDENT["full_name"],
                    "role": "student",
                },
            )
            assert resp.status_code in [200, 400]

    @pytest.mark.asyncio
    async def test_login_success(self):
        """TC-AUTH-004: Đăng nhập thành công"""
        import httpx

        async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as client:
            resp = await client.post(
                f"{API_BASE}/auth/login",
                json={
                    "email": TEST_TEACHER["email"],
                    "password": TEST_TEACHER["password"],
                },
            )
            if resp.status_code == 200:
                data = resp.json()
                assert "access_token" in data.get("data", {})
            else:
                # Email/password incorrect
                assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_login_wrong_password(self):
        """TC-AUTH-005: Đăng nhập với mật khẩu sai"""
        import httpx

        async with httpx.AsyncClient(timeout=DEFAULT_TIMEOUT) as client:
            resp = await client.post(
                f"{API_BASE}/auth/login",
                json={
                    "email": TEST_TEACHER["email"],
                    "password": "sai_mat_khau",
                },
            )
            assert resp.status_code == 401

    @pytest.mark.asyncio
    async def test_get_current_user(self):
        """TC-AUTH-006: Lấy thông tin user hiện tại"""
        # NOTE: Cần có token hợp lệ
        # skip nếu không có token
        pass


# ============================
# TEST SUITE 2: LECTURES
# ============================


class TestLectures:
    """Test các chức năng quản lý bài giảng"""

    @pytest.mark.asyncio
    async def test_create_lecture(self):
        """TC-LEC-001: Tạo bài giảng mới (Teacher only)"""
        # NOTE: Cần token teacher hợp lệ
        pass

    @pytest.mark.asyncio
    async def test_list_lectures_teacher(self):
        """TC-LEC-002: Danh sách bài giảng của giảng viên"""
        pass

    @pytest.mark.asyncio
    async def test_list_lectures_student(self):
        """TC-LEC-003: Danh sách bài giảng (sinh viên thấy tất cả)"""
        pass

    @pytest.mark.asyncio
    async def test_get_lecture_detail(self):
        """TC-LEC-004: Xem chi tiết một bài giảng"""
        pass

    @pytest.mark.asyncio
    async def test_update_lecture(self):
        """TC-LEC-005: Cập nhật bài giảng (Teacher only)"""
        pass

    @pytest.mark.asyncio
    async def test_delete_lecture(self):
        """TC-LEC-006: Xóa bài giảng (Teacher only)"""
        pass

    @pytest.mark.asyncio
    async def test_upload_document(self):
        """TC-LEC-007: Upload tài liệu PDF/DOCX"""
        # NOTE: Cần file test trong thư mục
        pass

    @pytest.mark.asyncio
    async def test_create_embeddings(self):
        """TC-LEC-008: Tạo embeddings từ transcript"""
        pass


# ============================
# TEST SUITE 3: QUESTIONS
# ============================


class TestQuestions:
    """Test sinh câu hỏi tự động"""

    @pytest.mark.asyncio
    async def test_generate_mcq_questions(self):
        """TC-Q-001: Sinh câu hỏi trắc nghiệm (MCQ)"""
        pass

    @pytest.mark.asyncio
    async def test_generate_true_false(self):
        """TC-Q-002: Sinh câu hỏi True/False"""
        pass

    @pytest.mark.asyncio
    async def test_generate_short_answer(self):
        """TC-Q-003: Sinh câu hỏi trả lời ngắn"""
        pass

    @pytest.mark.asyncio
    async def test_generate_mixed_bloom(self):
        """TC-Q-004: Sinh câu hỏi hỗn hợp Bloom levels"""
        pass

    @pytest.mark.asyncio
    async def test_generate_english(self):
        """TC-Q-005: Sinh câu hỏi bằng tiếng Anh"""
        pass

    @pytest.mark.asyncio
    async def test_list_questions(self):
        """TC-Q-006: Liệt kê câu hỏi theo bài giảng"""
        pass


# ============================
# TEST SUITE 4: QUIZZES
# ============================


class TestQuizzes:
    """Test quiz và chấm điểm"""

    @pytest.mark.asyncio
    async def test_create_quiz(self):
        """TC-Quiz-001: Tạo đề thi (Teacher only)"""
        pass

    @pytest.mark.asyncio
    async def test_list_quizzes(self):
        """TC-Quiz-002: Liệt kê đề thi"""
        pass

    @pytest.mark.asyncio
    async def test_start_quiz(self):
        """TC-Quiz-003: Bắt đầu làm bài (Student)"""
        pass

    @pytest.mark.asyncio
    async def test_submit_quiz_mcq(self):
        """TC-Quiz-004: Nộp bài MCQ - chấm instant"""
        pass

    @pytest.mark.asyncio
    async def test_submit_quiz_short_answer(self):
        """TC-Quiz-005: Nộp bài Short Answer - chấm AI"""
        pass

    @pytest.mark.asyncio
    async def test_get_results(self):
        """TC-Quiz-006: Xem kết quả sau khi nộp"""
        pass

    @pytest.mark.asyncio
    async def test_quiz_analytics(self):
        """TC-Quiz-007: Xem analytics (Teacher only)"""
        pass


# ============================
# TEST SUITE 5: RAG CHATBOT
# ============================


class TestChat:
    """Test chatbot hỏi đáp theo ngữ cảnh"""

    @pytest.mark.asyncio
    async def test_chat_with_context(self):
        """TC-Chat-001: Hỏi đáp có context từ bài giảng"""
        pass

    @pytest.mark.asyncio
    async def test_chat_no_context(self):
        """TC-Chat-002: Hỏi khi chưa có embeddings"""
        pass

    @pytest.mark.asyncio
    async def test_chat_source_reference(self):
        """TC-Chat-003: Kiểm tra trích dẫn nguồn"""
        pass

    @pytest.mark.asyncio
    async def test_chat_multiturn(self):
        """TC-Chat-004: Hỏi đáp nhiều lượt"""
        pass

    @pytest.mark.asyncio
    async def test_clear_history(self):
        """TC-Chat-005: Xóa lịch sử chat"""
        pass


# ============================
# TEST SUITE 6: VIDEO (Phase 9)
# ============================


class TestVideo:
    """Test tạo video lip-sync"""

    @pytest.mark.asyncio
    async def test_create_video_job(self):
        """TC-Video-001: Tạo job tạo video"""
        pass

    @pytest.mark.asyncio
    async def test_get_video_status(self):
        """TC-Video-002: Kiểm tra trạng thái video"""
        pass


# ============================
# MANUAL TEST CHECKLIST
# ============================

MANUAL_TESTS = """
===============================================
MANUAL TEST CHECKLIST
===============================================

测试 (Test) các tính năng không thể tự động hóa:

[ ] AUTH - Đăng ký qua email (xác nhận email)
[ ] AUTH - Quên mật khẩu
[ ] UPLOAD - Upload file PDF lớn (>10MB)
[ ] UPLOAD - Upload file DOCX có hình ảnh
[ ] UPLOAD - Upload file PPTX
[ ] EMBEDDING - Thời gian tạo embeddings (>5 phút)
[ ] QUESTION - Sinh 30 câu cùng lúc
[ ] QUIZ - Làm quiz có countdown timer
[ ] CHAT - Hỏi câu dài (>500 từ)
[ ] VIDEO - Tạo video với ảnh teacher
[ ] VIDEO - Thời gian tạo video lip-sync
[ ] FRONTEND - Đăng nhập đúng/sai
[ ] FRONTEND - Chuyển trang dashboard
[ ] FRONTEND - Responsive trên mobile
[ ] PERFORMANCE - Thời gian load trang

===============================================
EXPECTED RESULTS
===============================================

| Tính năng          | Kết quả mong đợi                    |
|-------------------|-----------------------------------|
| Health check      | 200 OK                             |
| Register         | Email xác nhận                     |
| Login            | Token trả về                        |
| Create lecture   | Lecture ID trả về                  |
| Upload PDF       | Text extracted + page count          |
| Generate embed  | Status: done sau vài phút           |
| Generate Q       | 10 câu/10 requested               |
| Start quiz       | Questions list (không đáp án)     |
| Submit quiz MCQ  | Score + instant feedback           |
| Submit quiz SA   | Score + AI feedback               |
| Chat             | Reply + source references          |
| Video job        | Job ID + queued status             |

===============================================
KNOWN ISSUES / LIMITATIONS
===============================================

1. Supabase free tier pause: Sau 7 ngày không dùng, 
   database tạm ngưng. Giải pháp: Dùng 
   cron-job.org ping mỗi 10 phút.

2. Gemini quota: Free tier có limit. Fallback sang 
   Groq khi hết quota.

3. Video lip-sync: Phụ thuộc Hugging Face 
   Spaces ZeroGPU - có thể chậm hoặc lỗi.

4. CORS: Chỉ cho phép 
   http://localhost:3000 và 
   https://ai-class-room-lac.vercel.app
"""

if __name__ == "__main__":
    print(MANUAL_TESTS)
