import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Class Room – Nền tảng hỗ trợ dạy và học",
  description:
    "Nền tảng hỗ trợ giảng viên và sinh viên với bài giảng số, bộ câu hỏi và công cụ học tập theo ngữ cảnh.",
};

export default function HomePage() {
  return (
    <div className="landing">
      {/* Navbar */}
      <nav className="l-nav">
        <div className="l-nav-brand">
          <div className="l-nav-brand-mark">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
              <path d="M6 12v5c3 3 9 3 12 0v-5"/>
            </svg>
          </div>
          AI Class Room
        </div>
        <div className="l-nav-links">
          <Link href="/login" className="l-nav-login" id="nav-login">Đăng nhập</Link>
          <Link href="/register" className="l-nav-cta" id="nav-register">Bắt đầu miễn phí</Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="l-hero">
        <div className="l-hero-label">
          <span className="l-hero-label-dot" />
          Dự án nghiên cứu ICTU · 2026
        </div>
        <h1 className="l-hero-title">
          Nền tảng hỗ trợ<br />
          <span>dạy và học hiệu quả hơn</span>
        </h1>
        <p className="l-hero-desc">
          Quản lý bài giảng, tạo bộ câu hỏi, theo dõi kết quả và hỗ trợ học tập theo nội dung môn học.
        </p>
        <div className="l-hero-actions">
          <Link href="/register" className="l-btn-primary" id="hero-start">
            Tạo tài khoản
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </Link>
          <Link href="/login" className="l-btn-secondary" id="hero-login">
            Đã có tài khoản
          </Link>
        </div>

        <div className="l-trust">
          <span className="l-trust-item">Câu hỏi theo nội dung bài giảng</span>
          <span className="l-trust-item">Trao đổi theo ngữ cảnh học tập</span>
          <span className="l-trust-item">Bài giảng video từ kịch bản</span>
        </div>
      </section>

      {/* Feature grid */}
      <section className="l-features">
        <div className="l-feature" id="feat-questions">
          <div className="l-feature-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
              <circle cx="12" cy="12" r="10"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <h3 className="l-feature-title">Sinh câu hỏi tự động</h3>
          <p className="l-feature-desc">
            Tạo câu hỏi trắc nghiệm và tự luận ngắn từ tài liệu bài giảng.
          </p>
        </div>

        <div className="l-feature" id="feat-rag">
          <div className="l-feature-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
          </div>
          <h3 className="l-feature-title">Hỏi đáp theo bài học</h3>
          <p className="l-feature-desc">
            Trao đổi nhanh với trợ lý học tập dựa trên nội dung đã tải lên.
          </p>
        </div>

        <div className="l-feature" id="feat-video">
          <div className="l-feature-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="23 7 16 12 23 17 23 7"/>
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
            </svg>
          </div>
          <h3 className="l-feature-title">Video bài giảng</h3>
          <p className="l-feature-desc">
            Tạo video từ kịch bản, ảnh giảng viên và giọng đọc tự động.
          </p>
        </div>

        <div className="l-feature" id="feat-quiz">
          <div className="l-feature-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 11 12 14 22 4"/>
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
            </svg>
          </div>
          <h3 className="l-feature-title">Kiểm tra và phản hồi</h3>
          <p className="l-feature-desc">
            Tổ chức bài kiểm tra và xem phản hồi kết quả ngay trên hệ thống.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="l-footer">
        <div className="l-footer-left">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
          </svg>
          AI Class Room · ICTU 2026
        </div>
        <div className="l-footer-right">
          <span className="l-footer-badge">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            Chi phí thấp
          </span>
          · Hạ tầng triển khai linh hoạt
        </div>
      </footer>
    </div>
  );
}
