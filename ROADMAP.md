# Lộ trình AI Class Room / AI Class Room Roadmap

**Tiếng Việt** · [English](#english)

Mốc đối chiếu ngày 15/11/2026 là web production [`9bab4b6`](https://github.com/davidhevn/notebooklm-web/commit/9bab4b6). Xem [README](README.md) để biết phạm vi minh chứng.

1. Bổ sung đoạn nguồn cho các câu Bloom còn thiếu. Thẩm định nhãn độc lập và báo kết quả theo từng bậc.
2. Ghép mỗi trích dẫn RAG với đúng đoạn nguồn và nhận định. Bổ sung mẫu khác chủ đề và câu ngoài nguồn.
3. Triển khai bản sửa renderer, dựng lại một clip có phụ đề dài và kiểm tra vùng hiển thị. Xác minh giọng mẫu, lip-sync và đo thời gian đầu cuối với video dài 10 phút.
4. Nhập thử Moodle XML trên môi trường đích. Xác nhận đáp án trắc nghiệm và hướng dẫn chấm tự luận. Đối chiếu chấm câu ngắn trong AI Class Room với người chấm trên nhiều rubric.
5. Chạy lại các luồng giảng viên, sinh viên và xuất PPTX qua giao diện trên bản production mới. Ghi phiên bản, đầu vào và kết quả cho từng ca.

## English

The baseline is web production commit `9bab4b6` as verified on November 15, 2026. See the [README](README.md) for evidence and limitations.

Priorities are independent Bloom review, citation-level RAG evaluation, a new renderer deployment and video benchmarks, Moodle import validation, and regression testing of the teacher and student workflows on the current deployment. Record output and scope for each test before updating an acceptance claim.
