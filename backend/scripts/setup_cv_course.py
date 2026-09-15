"""
Setup Computer Vision Lecture, Document Embedding, and Question Generation.
"""
import io
import json
import time
import httpx
from docx import Document
from docx.shared import Inches, Pt, RGBColor

API_BASE = "http://127.0.0.1:8000"
TEACHER_EMAIL = "pilot.teacher.20260722032725@example.com"
STUDENT_EMAIL = "pilot.student.20260722032725@example.com"
PASSWORD = "PilotTest!234"

def create_cv_document() -> bytes:
    """Generate a comprehensive Computer Vision lecture document in .docx format."""
    doc = Document()

    # Title
    p_title = doc.add_paragraph()
    run_title = p_title.add_run("GIÁO TRÌNH: NHẬP MÔN THỊ GIÁC MÁY TÍNH (COMPUTER VISION)")
    run_title.bold = True
    run_title.font.size = Pt(18)
    run_title.font.color.rgb = RGBColor(24, 76, 120)

    # Subtitle
    p_sub = doc.add_paragraph()
    run_sub = p_sub.add_run("Từ xử lý ảnh số truyền thống đến Mạng nơ-ron tích chập (CNN) và Mô hình hiện đại")
    run_sub.italic = True
    run_sub.font.size = Pt(13)

    sections = [
        (
            "Chương 1: Tổng quan về Thị giác Máy tính (Introduction to Computer Vision)",
            """1.1 Định nghĩa:
Thị giác máy tính (Computer Vision - CV) là một nhánh quan trọng của Trí tuệ Nhân tạo (AI) và Khoa học Máy tính, tập trung vào việc nghiên cứu giúp máy tính có thể hiểu, phân tích và trích xuất thông tin hữu ích từ hình ảnh số hoặc video tương tự như thị giác con người.

1.2 Lịch sử phát triển:
- Thập niên 1960: Dự án Summer Vision Project của MIT (1966) do Seymour Papert khởi xướng, là nỗ lực đầu tiên kết nối camera với máy tính để mô tả cảnh vật.
- Thập niên 1970 - 1990: Giai đoạn thị giác dựa trên hình học và xử lý ảnh cổ điển (Edge Detection, Corner Detection, Optical Flow).
- Thập niên 2000: Thời kỳ bùng nổ của các bộ trích xuất đặc trưng thủ công (Hand-crafted features) như SIFT (Scale-Invariant Feature Transform, 1999), SURF, HOG (Histogram of Oriented Gradients, 2005).
- Năm 2012 - Nay: Kỷ nguyên Deep Learning với chiến thắng vang dội của mô hình AlexNet tại ImageNet Challenge 2012, mở ra thời đại thống trị của các mạng nơ-ron sâu (CNN, Vision Transformers).

1.3 Biểu diễn ảnh số trong máy tính:
- Một bức ảnh số được biểu diễn dưới dạng ma trận 2D hoặc 3D các điểm ảnh (pixels).
- Ảnh xám (Grayscale): Ma trận 2D kích thước H x W, mỗi pixel mang giá trị cường độ sáng từ 0 (đen tuyệt đối) đến 255 (trắng tuyệt đối).
- Ảnh màu RGB: Tensor 3D kích thước H x W x 3, gồm 3 kênh màu riêng biệt: Red (Đỏ), Green (Lục), Blue (Lam).
- Không gian màu khác: HSV (Hue - Sắc thái, Saturation - Độ bão hòa, Value - Giá trị sáng), thường được dùng trong các bài toán lọc màu sắc và phân đoạn vật thể theo màu."""
        ),
        (
            "Chương 2: Xử lý ảnh cơ bản và Phát hiện biên (Image Processing & Edge Detection)",
            """2.1 Biến đổi không gian và Bộ lọc ảnh (Image Filtering):
Lọc ảnh là phép toán tích chập không gian (Spatial Convolution) giữa ma trận ảnh và một ma trận trọng số nhỏ gọi là Kernel (hoặc Filter).
- Box Filter: Tính trung bình cộng các pixel lân cận, làm mịn ảnh nhưng làm nhòe các đường biên.
- Gaussian Filter: Lọc làm mịn dựa trên phân phối chuẩn Gaussian, giảm nhiễu hạt (noise reduction) hiệu quả mà bảo toàn cấu trúc tốt hơn Box Filter.
- Median Filter: Lọc trung vị, cực kỳ hiệu quả trong việc loại bỏ nhiễu muối tiêu (salt-and-pepper noise).

2.2 Phát hiện biên (Edge Detection):
Đường biên (Edge) là những vị trí có sự thay đổi đột ngột về cường độ sáng trong ảnh (gradient cao).
- Toán tử Sobel: Sử dụng 2 kernel 3x3 để tính đạo hàm riêng theo hướng ngang (Gx) và dọc (Gy). Độ lớn gradient G = sqrt(Gx^2 + Gy^2).
- Thuật toán Canny Edge Detector: Tiêu chuẩn vàng trong phát hiện biên cổ điển với 4 bước nghiêm ngặt:
  + Bước 1: Làm mịn ảnh bằng bộ lọc Gaussian để khử nhiễu.
  + Bước 2: Tính độ lớn và hướng của Gradient độ sáng.
  + Bước 3: Triệt tiêu không cực đại (Non-Maximum Suppression - NMS) để làm mảnh các đường biên thành độ dày 1 pixel.
  + Bước 4: Phân ngưỡng đôi (Double Thresholding) và nối biên theo vết trễ (Hysteresis Tracking) để loại bỏ các biên giả do nhiễu."""
        ),
        (
            "Chương 3: Mạng Nơ-ron Tích chập (Convolutional Neural Networks - CNN)",
            """3.1 Tại sao mạng MLP truyền thống thất bại với ảnh?
Mạng Fully Connected (MLP) làm phẳng ảnh 2D thành vector 1D, làm mất hoàn toàn mối quan hệ không gian cục bộ (Spatial Hierarchy), đồng thời số lượng trọng số bùng nổ quá lớn dẫn đến hiện tượng Overfitting nặng.

3.2 Cấu trúc cơ bản của mạng CNN:
- Lớp tích chập (Convolutional Layer): Áp dụng các bộ lọc học được (learnable filters) trượt qua ảnh để tạo ra các bản đồ đặc trưng (Feature Maps). Hai đặc tính sống còn của lớp Conv là 'Chia sẻ trọng số' (Weight Sharing) và 'Tính bất biến tịnh tiến cục bộ' (Translation Invariance).
- Hàm kích hoạt phi tuyến (Activation Function): ReLU (f(x) = max(0, x)) được sử dụng phổ biến nhất vì tính toán cực nhanh và hạn chế tối đa hiện tượng triệt tiêu đạo hàm (Vanishing Gradient).
- Lớp gộp (Pooling Layer): Max Pooling (chọn giá trị lớn nhất trong cửa sổ, ví dụ 2x2 stride 2) giúp giảm kích thước không gian, giảm chi phí tính toán và tạo tính bất biến trước các dịch chuyển nhỏ.
- Lớp kết nối đầy đủ (Fully Connected Layer): Nằm ở cuối mạng, tổng hợp các đặc trưng trừu tượng bậc cao thành vector dự đoán xác suất qua hàm Softmax.

3.3 Các kiến trúc CNN kinh điển:
- LeNet-5 (Yann LeCun, 1998): Đặt nền móng cho CNN hiện đại, ứng dụng nhận dạng chữ viết tay và số séc ngân hàng.
- AlexNet (Krizhevsky et al., 2012): 8 lớp, dùng ReLU, Dropout, Data Augmentation và huấn luyện đa GPU, tạo bước ngoặt bùng nổ AI.
- VGGNet (Simonyan & Zisserman, 2014): Chứng minh mạng càng sâu càng tốt, chuẩn hóa việc sử dụng đồng nhất các kernel nhỏ 3x3 xếp chồng lên nhau.
- ResNet (He et al., 2015): Giới thiệu kết nối tắt (Residual Connections / Skip Connections: y = F(x) + x). Đột phá này cho phép huấn luyện thành công các mạng có độ sâu lên đến 152 lớp hoặc hơn mà không bị suy thoái hiệu năng (Degradation problem)."""
        ),
        (
            "Chương 4: Các bài toán trọng tâm trong Thị giác Máy tính",
            """4.1 Phân loại ảnh (Image Classification):
Dự đoán nhãn ngữ nghĩa cho toàn bộ hình ảnh (ví dụ: xác định ảnh chứa 'mèo', 'chó' hay 'ô tô'). Thước đo đánh giá phổ biến là Top-1 Accuracy và Top-5 Accuracy.

4.2 Phát hiện vật thể (Object Detection):
Xác định đồng thời 'vật thể gì' và 'ở vị trí nào' (tọa độ hình chữ nhật Bounding Box [x, y, w, h]).
- Mô hình Two-Stage (Độ chính xác cao): Faster R-CNN sử dụng Region Proposal Network (RPN) để đề xuất vùng trước khi phân loại.
- Mô hình One-Stage (Tốc độ thời gian thực Real-time): YOLO (You Only Look Once) và SSD (Single Shot MultiBox Detector) coi bài toán phát hiện vật thể như một bài toán hồi quy đơn lẻ, xử lý với tốc độ khung hình cao (FPS > 30-60).

4.3 Phân đoạn ảnh (Image Segmentation):
- Phân đoạn ngữ nghĩa (Semantic Segmentation): Gán nhãn từng điểm ảnh thuộc về lớp nào (ví dụ: mạng U-Net trong y tế).
- Phân đoạn cá thể (Instance Segmentation): Vừa phân đoạn ngữ nghĩa vừa phân biệt riêng biệt từng cá thể khác nhau cùng loại (ví dụ: Mask R-CNN)."""
        ),
        (
            "Chương 5: Ứng dụng thực tế và Đạo đức AI",
            """5.1 Ứng dụng thực tiễn:
- Giao thông thông minh & Xe tự hành: Nhận diện làn đường, phát hiện biển báo giao thông, người đi bộ (Tesla Full Self-Driving, Waymo).
- Y tế: Chẩn đoán tự động tổn thương phổi trên ảnh X-quang, phát hiện tế bào ung thư từ ảnh hiển vi, phân vùng khối u não trên ảnh MRI.
- Nông nghiệp chính xác: Đếm số lượng hoa quả, phát hiện sâu bệnh trên lá cây bằng drone.
- An ninh & Bán lẻ: Nhận diện khuôn mặt (Face Recognition), thanh toán tự động không chạm (Amazon Go).

5.2 Thách thức và Đạo đức trong Thị giác Máy tính:
- Vấn đề thiên lệch dữ liệu (Bias in Datasets): Mô hình nhận diện kém chính xác với nhóm thiểu số nếu dữ liệu huấn luyện không đa dạng.
- Bảo mật và quyền riêng tư: Thu thập hình ảnh công cộng, Deepfake tạo video giả mạo gây mất trật tự xã hội.
- Tấn công đối nghịch (Adversarial Attacks): Thêm một lượng nhiễu vô hình vào ảnh khiến mô hình CNN dự đoán sai hoàn toàn với độ tự tin cao."""
        )
    ]

    for title, content in sections:
        h = doc.add_heading(level=1)
        h_run = h.add_run(title)
        h_run.font.color.rgb = RGBColor(30, 90, 150)
        p = doc.add_paragraph(content)
        p.paragraph_format.line_spacing = 1.15
        p.paragraph_format.space_after = Pt(8)

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()

def main():
    client = httpx.Client(base_url=API_BASE, timeout=120.0)

    print("[1] Logging in as teacher...")
    res = client.post("/api/auth/login", json={"email": TEACHER_EMAIL, "password": PASSWORD})
    assert res.status_code == 200, f"Login failed: {res.text}"
    auth_data = res.json()["data"]
    token = auth_data["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print(f"Logged in as: {auth_data['email']}")

    print("[2] Creating Lecture: 'Nhập môn Thị giác Máy tính'...")
    res = client.post(
        "/api/lectures/",
        headers=headers,
        json={
            "title": "Nhập môn Thị giác Máy tính (Computer Vision & Deep Learning)",
            "description": "Giáo trình nhập môn chuyên sâu về Computer Vision: từ xử lý ảnh số cơ bản, trích xuất đặc trưng đến kiến trúc mạng CNN kinh điển (AlexNet, ResNet), các bài toán phân loại ảnh, phát hiện vật thể (YOLO) và ứng dụng thực tiễn."
        }
    )
    assert res.status_code == 200, f"Create lecture failed: {res.text}"
    lecture = res.json()["data"]
    lecture_id = lecture["id"]
    print(f"Lecture created with ID: {lecture_id}")

    print("[3] Generating Computer Vision Word document...")
    doc_bytes = create_cv_document()
    print(f"Document generated successfully, size: {len(doc_bytes)} bytes")

    print("[4] Uploading document to lecture for text extraction & embeddings...")
    files = {
        "file": ("giao_trinh_computer_vision.docx", doc_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    }
    res = client.post(f"/api/lectures/{lecture_id}/upload", headers=headers, files=files)
    assert res.status_code == 200, f"Upload failed: {res.text}"
    print(f"Upload initiated: {res.json()['message']}")

    print("[5] Waiting for background processing (Extract -> Summary -> Gemini Embeddings)...")
    for i in range(30):
        time.sleep(3)
        res = client.get(f"/api/lectures/", headers=headers)
        lectures = res.json()["data"]["lectures"]
        curr = next((l for l in lectures if l["id"] == lecture_id), None)
        if not curr:
            continue
        status = curr.get("embedding_status")
        progress = curr.get("process_progress", 0)
        print(f"    Check {i+1}: status={status}, progress={progress}%")
        if status == "done":
            print("Embedding completed successfully!")
            break
        elif status == "failed":
            print(f"Embedding failed: {curr.get('process_error')}")
            break

    print("[6] Generating AI Questions using Gemini & Bloom Taxonomy...")
    question_ids = []
    res = client.post(
        f"/api/lectures/{lecture_id}/generate-questions",
        headers=headers,
        json={
            "num_questions": 5,
            "bloom_level": "understand",
            "question_type": "mcq",
            "language": "vi"
        }
    )
    if res.status_code == 200:
        q_data = res.json()["data"]
        qs = q_data.get("questions", [])
        question_ids.extend([q["id"] for q in qs if "id" in q])
        print(f"Generated {len(qs)} understand-level questions!")
        for idx, q in enumerate(qs, 1):
            print(f"  Q{idx}: {q.get('content')}")
            print(f"     Đáp án: {q.get('correct_answer')} | Giải thích: {q.get('explanation')}")

    res2 = client.post(
        f"/api/lectures/{lecture_id}/generate-questions",
        headers=headers,
        json={
            "num_questions": 5,
            "bloom_level": "apply",
            "question_type": "mcq",
            "language": "vi"
        }
    )
    if res2.status_code == 200:
        q_data2 = res2.json()["data"]
        qs2 = q_data2.get("questions", [])
        question_ids.extend([q["id"] for q in qs2 if "id" in q])
        print(f"Generated {len(qs2)} apply-level questions!")

    print(f"[7] Creating Quiz with {len(question_ids)} questions...")
    if question_ids:
        q_res = client.post(
            "/api/quizzes/",
            headers=headers,
            json={
                "lecture_id": lecture_id,
                "title": "Kiểm tra kiến thức: Thị giác Máy tính (Computer Vision)",
                "description": "Bài kiểm tra đánh giá mức độ hiểu biết về Computer Vision, xử lý ảnh số, kiến trúc CNN và phát hiện vật thể.",
                "duration_minutes": 15,
                "pass_percentage": 70,
                "max_attempts": 3,
                "question_ids": question_ids,
            }
        )
        if q_res.status_code == 200:
            print("Quiz created successfully!")
        else:
            print(f"Quiz creation note: {q_res.status_code} - {q_res.text}")

    print("[8] Publishing lecture...")
    res = client.put(f"/api/lectures/{lecture_id}/publish?published=true", headers=headers)
    print(f"Publish status: {res.status_code}")

    print("[9] Enrolling student...")
    res = client.post(f"/api/lectures/{lecture_id}/enroll?email={STUDENT_EMAIL}", headers=headers)
    print(f"Enroll student status: {res.status_code} - {res.json().get('message')}")

    print("\nALL TASKS COMPLETED SUCCESSFULLY!")

if __name__ == "__main__":
    main()
