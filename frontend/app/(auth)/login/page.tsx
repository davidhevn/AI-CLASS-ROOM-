"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";

export default function LoginPage() {
  const [error, setError]   = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);
    const result = await signIn(formData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    }
  }

  return (
    <div className="auth-root">
      {/* Left panel — branding */}
      <div className="auth-panel-left">
        <div className="auth-panel-left-bg" />
        <div className="auth-left-content">
          <div className="auth-left-brand">
            <div className="auth-left-brand-mark">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
                <path d="M6 12v5c3 3 9 3 12 0v-5"/>
              </svg>
            </div>
            AI Class Room
          </div>

          <div className="auth-left-hero">
            <h2 className="auth-left-title">
              Dạy và học<br />
              <span>thông minh hơn</span>
            </h2>
            <p className="auth-left-desc">
              Nền tảng AI hỗ trợ giảng dạy tự động hoá sinh câu hỏi,
              chấm điểm và tạo video bài giảng.
            </p>
            <div className="auth-left-stats">
              <div className="auth-stat">
                <div className="auth-stat-value">Gemini</div>
                <div className="auth-stat-label">LLM chính</div>
              </div>
              <div className="auth-stat">
                <div className="auth-stat-value">pgvector</div>
                <div className="auth-stat-label">RAG Vector DB</div>
              </div>
              <div className="auth-stat">
                <div className="auth-stat-value">Bloom</div>
                <div className="auth-stat-label">Taxonomy câu hỏi</div>
              </div>
              <div className="auth-stat">
                <div className="auth-stat-value">$0</div>
                <div className="auth-stat-label">Chi phí hạ tầng</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="auth-panel-right">
        <div className="auth-form-wrapper">
          <div className="auth-form-header">
            <h1 className="auth-form-title">Đăng nhập</h1>
            <p className="auth-form-subtitle">Nhập thông tin tài khoản để tiếp tục</p>
          </div>

          {error && (
            <div className="auth-alert-error" id="login-error">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0, marginTop:1}}>
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {error}
            </div>
          )}

          <form action={handleSubmit} className="auth-form-body">
            <div className="form-group">
              <label htmlFor="email" className="form-label">Email</label>
              <input
                id="email" name="email" type="email"
                placeholder="name@example.com"
                required autoComplete="email"
                className="form-input"
              />
            </div>

            <div className="form-group">
              <label htmlFor="password" className="form-label">Mật khẩu</label>
              <input
                id="password" name="password" type="password"
                placeholder="Tối thiểu 6 ký tự"
                required minLength={6} autoComplete="current-password"
                className="form-input"
              />
            </div>

            <button
              type="submit" id="login-submit"
              className="form-submit" disabled={loading}
            >
              {loading
                ? <span className="form-spinner" />
                : <>
                    Đăng nhập
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14M12 5l7 7-7 7"/>
                    </svg>
                  </>
              }
            </button>
          </form>

          <p className="form-footer">
            Chưa có tài khoản?{" "}
            <Link href="/register" className="form-link" id="goto-register">
              Tạo tài khoản
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
