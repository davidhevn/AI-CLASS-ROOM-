# Báo cáo tổng kết đề tài NCKH sinh viên

**Đề tài:** Nghiên cứu xây dựng hệ thống AI Class Room  
**Chủ nhiệm:** Nguyễn Đại Hoàng — CNNT QT K22B  
**Cố vấn:** ThS. Vũ Đức Quang  
**Đơn vị:** Viện Đào tạo Quốc tế — Trường ĐH CNTT&TT Thái Nguyên (ICTU)  
**Thời gian:** 01/2026 – 12/2026  
**Bản này:** khung nghiệm thu + số liệu đã có tính đến 2026-08-08 (cập nhật lại sau cohort T10)

---

## 1. Tổng quan và mục tiêu

Xây dựng hệ thống hỗ trợ dạy–học tích hợp: (1) sinh câu hỏi theo Bloom, (2) quiz + chấm tự động, (3) RAG chatbot theo học liệu, (4) video lip-sync, (5) theo dõi tiến độ — triển khai trên hạ tầng free-tier / chi phí thấp.

**Demo production**

- Frontend: https://ai-class-room-lac.vercel.app  
- API: https://ai-class-room-api-03ba2450-cc5e-4774-b3fa-67f55b629f4d.fly.dev  
- InsForge: https://di33vg9f.ap-southeast.insforge.app  

## 2. Phương pháp nghiên cứu

1. Khảo sát công nghệ (LLM, RAG, lip-sync, free-tier hosting).  
2. Đặc tả SRS và thiết kế schema/API.  
3. Hiện thực hóa Next.js + FastAPI + InsForge (Postgres/pgvector/Auth/Storage).  
4. Thực nghiệm pilot quy mô nhỏ: **2–3 GV + 8–15 SV**.  
5. Đo các chỉ số thuyết minh (Bloom, SUS, video, uptime, VI/EN).

## 3. Kiến trúc hệ thống

```text
Browser → Vercel (Next.js + InsForge Auth/profiles)
            → InsForge Compute (FastAPI)
            → InsForge DB / Storage / Auth
```

Chi tiết kỹ thuật: [`docs/TECHNICAL.md`](TECHNICAL.md).

## 4. Kết quả thực nghiệm (cập nhật dần)

Nguồn máy: `backend/evaluation/acceptance_summary.json` (sinh bởi `node scripts/summarize_acceptance.mjs`).

| Tiêu chí | Mục tiêu | Thực tế (2026-08-08) | Ghi chú |
|----------|----------|----------------------|---------|
| Bloom accuracy | ≥ 85% | xem `acceptance_summary.json` → bloom | Calibration kỹ thuật 9 câu hệ thống; chờ GV review thêm |
| Video time / 10 phút | < 5 phút | Chưa đạt đo hợp lệ | 3 job lịch sử `failed` — đo lại T10 |
| SUS | ≥ 68 | Chưa có phản hồi cohort | Form sẵn: `docs/evaluation/SUS_FORM_GUIDE.md` |
| Uptime 30 ngày | ≥ 95% | Baseline probe đã bắt đầu | Cần chạy `uptime_probe.mjs` ≥ 30 ngày |
| VI + EN | Có | Một phần | Login VI OK; EN materials sẵn; đủ checklist sau cohort |

**Quy tắc báo cáo:** không ghi “đạt” khi giá trị còn `null` hoặc chưa đủ cửa sổ đo.

## 5. Phân tích và thảo luận

- Kiến trúc tách PostgREST khỏi dữ liệu khóa học (API service role) giảm rủi ro lộ đáp án.  
- Video lip-sync phụ thuộc HF Spaces/GPU free — job fail cần được nêu rõ là hạn chế hạ tầng, không phải thiếu module.  
- Pilot nhỏ không suy diễn toàn trường; đủ cho nghiệm thu NCKH cấp sinh viên nếu số liệu được điền đủ sau T10.

## 6. Kết luận và hướng phát triển

**Kết luận tạm thời:** hệ thống demo đã vận hành (auth, dashboard, API healthy); gói đánh giá và quy trình thu thập đã sẵn sàng; số liệu nghiệm thu đầy đủ sẽ hoàn tất sau cohort T09–T10 và cửa sổ uptime 30 ngày.

**Hướng phát triển:** ổn định video pipeline; mở rộng cohort; cân nhắc Cloudflare Workers sau nghiệm thu; bổ sung DeepSeek khi cần so sánh LLM.

## 7. Tài liệu tham khảo (rút gọn)

1. Bloom, B. S. — Taxonomy of Educational Objectives.  
2. Tài liệu InsForge / Next.js / FastAPI (bản online tại thời điểm triển khai).  
3. Thuyết minh đề tài AI Class Room (file `Thuyết minh đề tài.docx`).  
4. `docs/PILOT_RUNBOOK.md`, `docs/GO_LIVE_REPORT.md`, `docs/evaluation/*`.

## 8. Phụ lục

- `backend/evaluation/bloom_review.csv`  
- `backend/evaluation/sus_responses.csv`  
- `backend/evaluation/video_bench.csv`  
- `backend/evaluation/rag_bench.csv`  
- `backend/evaluation/uptime_log.csv`  
- `docs/_smoke_m1_results.json`  
- `docs/_e2e_online_results.json`  
- Demo video: theo `docs/evaluation/DEMO_VIDEO_SCRIPT.md` (link cập nhật khi upload)
