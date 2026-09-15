"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  oauth_failed: "Đăng nhập Google thất bại. Vui lòng thử lại.",
  missing_verifier: "Phiên Google hết hạn. Vui lòng thử lại.",
  exchange_failed: "Không thể xác thực Google. Vui lòng thử lại.",
  oauth_init_failed: "Không khởi tạo được đăng nhập Google.",
  session_expired: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
};

function formatAuthError(rawError: string): string {
  const decoded = decodeURIComponent(rawError);
  if (OAUTH_ERROR_MESSAGES[rawError]) return OAUTH_ERROR_MESSAGES[rawError];
  if (decoded.includes("Service Unavailable") || decoded.includes("503")) {
    return "Dịch vụ đăng nhập Google chưa được kích hoạt trên hệ thống (vui lòng cấu hình Google OAuth trong InsForge Dashboard hoặc dùng tài khoản Email/Mật khẩu).";
  }
  if (decoded.includes("BLOCKED_BY_CLIENT") || decoded.includes("blocked")) {
    return "Trình duyệt hoặc tiện ích chặn quảng cáo (AdBlock) đã chặn đăng nhập Google. Vui lòng tắt AdBlock cho trang này và thử lại.";
  }
  return decoded;
}

export default function LoginPage() {
  const [error, setError]   = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [nextPath, setNextPath] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("error");
    const next = params.get("next");
    if (next?.startsWith("/") && !next.startsWith("//")) {
      setNextPath(next);
    }
    if (!oauthError) return;
    setError(formatAuthError(oauthError));
  }, []);

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);
    if (nextPath) formData.set("next", nextPath);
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
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z"/>
                <path d="M6 12v5c3 3 9 3 12 0v-5"/>
              </svg>
            </div>
            AI Class Room
          </div>

          <div className="auth-left-hero">
            <h2 className="auth-left-title">
              Bắt đầu phiên học<br />
              <span>nhanh và gọn</span>
            </h2>
            <p className="auth-left-desc">
              Đăng nhập để quản lý bài giảng, câu hỏi và tiến độ học tập trong một nơi duy nhất.
            </p>
            <div className="auth-left-stats">
              <div className="auth-stat">
                <div className="auth-stat-value">Bài giảng</div>
                <div className="auth-stat-label">Quản lý tập trung</div>
              </div>
              <div className="auth-stat">
                <div className="auth-stat-value">Câu hỏi</div>
                <div className="auth-stat-label">Tạo và chỉnh sửa nhanh</div>
              </div>
              <div className="auth-stat">
                <div className="auth-stat-value">Kiểm tra</div>
                <div className="auth-stat-label">Theo dõi kết quả</div>
              </div>
              <div className="auth-stat">
                <div className="auth-stat-value">Ổn định</div>
                <div className="auth-stat-label">Sử dụng hằng ngày</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="auth-panel-right">
        <div className="auth-theme-slot">
          <ThemeToggle />
        </div>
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

          <GoogleSignInButton label="Đăng nhập với Google" next={nextPath} />
          <div className="auth-divider" aria-hidden>
            <span>hoặc</span>
          </div>

          <form action={handleSubmit} className="auth-form-body">
            {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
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

          <p className="auth-back-home">
            <Link href="/">Quay lại trang chủ</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
