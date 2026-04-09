import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AI Class Room – Nền tảng học tập thông minh",
  description:
    "Hệ thống AI hỗ trợ dạy-học tích hợp Video Lip-sync, sinh câu hỏi tự động theo Bloom Taxonomy và RAG Chatbot thông minh.",
};

export default function HomePage() {
  return (
    <div className="landing">
      {/* Animated background */}
      <div className="landing-bg">
        <div className="landing-bg-orb landing-bg-orb--1" />
        <div className="landing-bg-orb landing-bg-orb--2" />
        <div className="landing-bg-orb landing-bg-orb--3" />
      </div>

      {/* Navbar */}
      <nav className="landing-nav">
        <div className="landing-nav-logo">
          <span>🎓</span> AI Class Room
        </div>
        <div className="landing-nav-links">
          <Link href="/login" className="landing-nav-link" id="nav-login">
            Đăng nhập
          </Link>
          <Link href="/register" className="landing-btn-outline" id="nav-register">
            Đăng ký miễn phí
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="landing-hero">
        <div className="hero-badge">
          <span>🚀</span> ICTU Research Project 2026
        </div>
        <h1 className="hero-title">
          Nền tảng học tập<br />
          <span className="hero-title-gradient">AI thông minh</span>
        </h1>
        <p className="hero-desc">
          Tự động sinh câu hỏi theo Bloom Taxonomy, RAG Chatbot hỏi-đáp ngữ cảnh,
          Video bài giảng Lip-sync — tất cả trong một hệ thống.
        </p>
        <div className="hero-actions">
          <Link href="/register" className="hero-btn-primary" id="hero-cta">
            Bắt đầu ngay
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Link>
          <Link href="/login" className="hero-btn-secondary" id="hero-login">
            Đã có tài khoản
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="landing-features">
        <div className="feature-card" id="feature-ai-questions">
          <div className="feature-icon">🤖</div>
          <h3 className="feature-title">Sinh câu hỏi AI</h3>
          <p className="feature-desc">
            Tự động tạo MCQ, True/False, Short Answer theo 6 cấp độ Bloom Taxonomy từ bài giảng
          </p>
        </div>
        <div className="feature-card" id="feature-rag-chat">
          <div className="feature-icon">💬</div>
          <h3 className="feature-title">RAG Chatbot</h3>
          <p className="feature-desc">
            Hỏi-đáp thông minh theo ngữ cảnh bài giảng, được hỗ trợ bởi Gemini 2.0 Flash
          </p>
        </div>
        <div className="feature-card" id="feature-video">
          <div className="feature-icon">🎬</div>
          <h3 className="feature-title">Video Lip-sync</h3>
          <p className="feature-desc">
            Tạo video bài giảng AI tự động từ kịch bản + ảnh giảng viên + giọng đọc Edge-TTS
          </p>
        </div>
        <div className="feature-card" id="feature-quiz">
          <div className="feature-icon">📝</div>
          <h3 className="feature-title">Quiz Thông minh</h3>
          <p className="feature-desc">
            Chấm điểm tự động, phản hồi chi tiết từng câu trả lời, theo dõi tiến độ học tập
          </p>
        </div>
      </section>

      {/* Free Badge */}
      <div className="landing-free-badge">
        <span>✅</span> 100% miễn phí – $0/tháng vĩnh viễn
      </div>
    </div>
  );
}
