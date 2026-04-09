"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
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
    <div className="auth-card">
      {/* Logo & Title */}
      <div className="auth-header">
        <div className="auth-logo">
          <span className="auth-logo-icon">🎓</span>
        </div>
        <h1 className="auth-title">AI Class Room</h1>
        <p className="auth-subtitle">Đăng nhập để tiếp tục học tập</p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="auth-error" id="login-error">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="8" fill="currentColor" opacity="0.15" />
            <path d="M8 4v5M8 11v1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          {error}
        </div>
      )}

      {/* Login Form */}
      <form action={handleSubmit} className="auth-form">
        <div className="auth-field">
          <label htmlFor="email" className="auth-label">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            placeholder="abc@email.com"
            required
            className="auth-input"
            autoComplete="email"
          />
        </div>

        <div className="auth-field">
          <label htmlFor="password" className="auth-label">Mật khẩu</label>
          <input
            id="password"
            name="password"
            type="password"
            placeholder="••••••••"
            required
            minLength={6}
            className="auth-input"
            autoComplete="current-password"
          />
        </div>

        <button
          type="submit"
          id="login-submit"
          className="auth-button"
          disabled={loading}
        >
          {loading ? (
            <span className="auth-spinner" />
          ) : (
            "Đăng nhập"
          )}
        </button>
      </form>

      {/* Footer */}
      <p className="auth-footer">
        Chưa có tài khoản?{" "}
        <Link href="/register" className="auth-link" id="goto-register">
          Đăng ký ngay
        </Link>
      </p>
    </div>
  );
}
