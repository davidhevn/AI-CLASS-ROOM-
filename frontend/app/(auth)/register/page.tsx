"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

function formatAuthError(rawError: string): string {
  const decoded = decodeURIComponent(rawError);
  if (decoded.includes("Service Unavailable") || decoded.includes("503")) {
    return "Dịch vụ đăng nhập/đăng ký Google chưa được kích hoạt trên hệ thống (vui lòng cấu hình Google OAuth trong InsForge Dashboard hoặc dùng tài khoản Email/Mật khẩu).";
  }
  if (decoded.includes("BLOCKED_BY_CLIENT") || decoded.includes("blocked")) {
    return "Trình duyệt hoặc tiện ích chặn quảng cáo (AdBlock) đã chặn Google. Vui lòng tắt AdBlock cho trang này và thử lại.";
  }
  return decoded;
}

export default function RegisterPage() {
  const [error, setError]     = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("error");
    if (!oauthError) return;
    setError(formatAuthError(oauthError));
  }, []);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);
    const result = await signUp(formData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    }
  }

  return (
    <div className="auth-root">
      {/* Left panel */}
      <div className="auth-panel-left">
        <div className="auth-panel-left-bg" />
        <div className="auth-left-content">
          <div className="auth-left-brand">
            <div className="auth-left-brand-mark">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
                <path d="M6 12v5c3 3 9 3 12 0v-5"/>
              </svg>
            </div>
            AI Class Room
          </div>
          <div className="auth-left-hero">
            <h2 className="auth-left-title">
              Tạo tài khoản mới<br />
              <span>và bắt đầu ngay</span>
            </h2>
            <p className="auth-left-desc">
              Tạo tài khoản sinh viên để tham gia các lớp học được giảng viên cấp quyền.
            </p>
            <div className="auth-left-stats">
              <div className="auth-stat">
                <div className="auth-stat-value">Giảng viên</div>
                <div className="auth-stat-label">Tạo bài và theo dõi lớp</div>
              </div>
              <div className="auth-stat">
                <div className="auth-stat-value">Sinh viên</div>
                <div className="auth-stat-label">Học và làm kiểm tra</div>
              </div>
              <div className="auth-stat">
                <div className="auth-stat-value">Tài liệu</div>
                <div className="auth-stat-label">Tập trung theo môn học</div>
              </div>
              <div className="auth-stat">
                <div className="auth-stat-value">Tiến độ</div>
                <div className="auth-stat-label">Theo dõi rõ ràng</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="auth-panel-right">
        <div className="auth-theme-slot">
          <ThemeToggle />
        </div>
        <div className="auth-form-wrapper">
          <div className="auth-form-header">
            <h1 className="auth-form-title">Tạo tài khoản</h1>
            <p className="auth-form-subtitle">Điền thông tin bên dưới để đăng ký</p>
          </div>

          {error && (
            <div className="auth-alert-error" id="register-error">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0, marginTop:1}}>
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {error}
            </div>
          )}

          <GoogleSignInButton label="Đăng ký với Google" />
          <div className="auth-divider" aria-hidden>
            <span>hoặc</span>
          </div>

          <form action={handleSubmit} className="auth-form-body">
            <div className="form-group">
              <label htmlFor="full_name" className="form-label">Họ và tên</label>
              <input
                id="full_name" name="full_name" type="text"
                placeholder="Nguyễn Văn A"
                required autoComplete="name"
                className="form-input"
              />
            </div>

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
                placeholder="Tối thiểu 8 ký tự"
                required minLength={8} maxLength={128} autoComplete="new-password"
                className="form-input"
              />
            </div>

            <p className="form-help">
              Tài khoản giảng viên được quản trị viên xác minh và cấp riêng.
            </p>

            <button
              type="submit" id="register-submit"
              className="form-submit" disabled={loading}
            >
              {loading
                ? <span className="form-spinner" />
                : <>
                    Tạo tài khoản
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14M12 5l7 7-7 7"/>
                    </svg>
                  </>
              }
            </button>
          </form>

          <p className="form-footer">
            Đã có tài khoản?{" "}
            <Link href="/login" className="form-link" id="goto-login">
              Đăng nhập
            </Link>
          </p>

          <p className="auth-back-home">
            <Link href="/">Quay lại trang chủ</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
