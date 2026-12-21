# Kết quả Kiểm thử Độc lập Pipeline Chấm Rubric 5 Bước

- Thời điểm chạy: `2026-12-21T08:09:31.007Z`
- Mô hình chấm: `DeepSeek-V4.1-Flash` qua `token-api.fpt.ai`
- Tổng số ca kiểm thử độc lập: **15** (Thấp: 5, Trung bình: 5, Cao: 5)
- **MAE tổng thể:** **0.53** / 10 điểm
- **RMSE tổng thể:** **0.75** / 10 điểm
- **Độ chính xác đúng khoảng điểm (Band Accuracy):** **14/15 (93.33%)**
- **Tỷ lệ phát hiện Case khó (Recall):** **7/9 (77.78%)**
- **Tổng số ca gắn cờ cần GV rà soát:** 8/15 (53.33%)

## Thống kê theo khoảng điểm

| Khoảng điểm | Số ca | Khoảng điểm AI thực đo | MAE | Đúng khoảng |
| --- | ---: | --- | ---: | ---: |
| Thấp (0,0–3,9) | 5 | 0 – 1 | 0.3 | 5/5 (100%) |
| Trung bình (4,0–6,9) | 5 | 5.5 – 8 | 0.8 | 4/5 (80%) |
| Cao (7,0–10,0) | 5 | 9 – 10 | 0.5 | 5/5 (100%) |

## Chi tiết 15 ca thực nghiệm

| Mã | Loại đề bài | Bloom | Điểm GV | Điểm AI | Sai số | Khoảng (GV → AI) | Case khó? | Lý do rà soát |
| --- | --- | --- | ---: | ---: | ---: | --- | --- | --- |
| R01 | Khái niệm / Định nghĩa | remember | 0.0 | 0.0 | 0.0 | Thấp → Thấp (Khớp) | Không | — |
| R02 | Quy trình / Cơ chế | apply | 0.0 | 0.0 | 0.0 | Thấp → Thấp (Khớp) | Không | — |
| R03 | So sánh / Phân tích | analyze | 0.0 | 0.0 | 0.0 | Thấp → Thấp (Khớp) | Không | — |
| R04 | Thiết kế / Đề xuất | create | 1.5 | 1.0 | 0.5 | Thấp → Thấp (Khớp) | Có | high_bloom_open_ended, partial_criteria_mismatch |
| R05 | So sánh / Phân tích | understand | 1.0 | 0.0 | 1.0 | Thấp → Thấp (Khớp) | Không | — |
| R06 | Khái niệm / Định nghĩa | remember | 6.0 | 8.0 | 2.0 | Trung bình → Cao (Lệch) | Không | — |
| R07 | Thiết kế / Đề xuất | create | 5.0 | 5.5 | 0.5 | Trung bình → Trung bình (Khớp) | Có | borderline_score, high_bloom_open_ended |
| R08 | So sánh / Phân tích | analyze | 6.5 | 5.5 | 1.0 | Trung bình → Trung bình (Khớp) | Có | borderline_score |
| R09 | Quy trình / Cơ chế | apply | 6.0 | 6.0 | 0.0 | Trung bình → Trung bình (Khớp) | Có | borderline_score, low_confidence |
| R10 | Thiết kế / Đề xuất | evaluate | 6.0 | 6.5 | 0.5 | Trung bình → Trung bình (Khớp) | Có | borderline_score, high_bloom_open_ended, low_confidence |
| R11 | Khái niệm / Định nghĩa | remember | 9.5 | 10.0 | 0.5 | Cao → Cao (Khớp) | Không | — |
| R12 | So sánh / Phân tích | understand | 9.0 | 9.0 | 0.0 | Cao → Cao (Khớp) | Có | partial_criteria_mismatch |
| R13 | Thiết kế / Đề xuất | create | 9.5 | 10.0 | 0.5 | Cao → Cao (Khớp) | Có | high_bloom_open_ended |
| R14 | So sánh / Phân tích | analyze | 9.0 | 10.0 | 1.0 | Cao → Cao (Khớp) | Không | — |
| R15 | Đánh giá / Lựa chọn | evaluate | 9.5 | 10.0 | 0.5 | Cao → Cao (Khớp) | Có | high_bloom_open_ended |
