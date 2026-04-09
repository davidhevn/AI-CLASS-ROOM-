"use client";

import { useState } from "react";
import Link from "next/link";
import { signUp } from "@/app/actions/auth";

export default function RegisterPage() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<"student" | "teacher">("student");

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);
    formData.set("role", role);
    const result = await signUp(formData);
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
        <h1 className="auth-title">Tạo tài khoản</h1>
        <p className="auth-subtitle">Tham gia AI Class Room ngay hôm nay</p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="auth-error" id="register-error">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="8" fill="currentColor" opacity="0.15" />
            <path d="M8 4v5M8 11v1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          {error}
        </div>
      )}

      {/* Register Form */}
      <form action={handleSubmit} className="auth-form">
        <div className="auth-field">
          <label htmlFor="full_name" className="auth-label">Họ và tên</label>
          <input
            id="full_name"
            name="full_name"
            type="text"
            placeholder="Nguyễn Văn A"
            required
            className="auth-input"
            autoComplete="name"
          />
        </div>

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
            autoComplete="new-password"
          />
        </div>

        {/* Role Selector */}
        <div className="auth-field">
          <label className="auth-label">Vai trò của bạn</label>
          <div className="role-selector">
            <button
              type="button"
              id="role-student"
              className={`role-option ${role === "student" ? "role-option--active" : ""}`}
              onClick={() => setRole("student")}
            >
              <span className="role-icon">📚</span>
              <span className="role-name">Sinh viên</span>
              <span className="role-desc">Học tập & làm bài kiểm tra</span>
            </button>
            <button
              type="button"
              id="role-teacher"
              className={`role-option ${role === "teacher" ? "role-option--active" : ""}`}
              onClick={() => setRole("teacher")}
            >
              <span className="role-icon">🏫</span>
              <span className="role-name">Giảng viên</span>
              <span className="role-desc">Tạo bài giảng & câu hỏi AI</span>
            </button>
          </div>
        </div>

        <button
          type="submit"
          id="register-submit"
          className="auth-button"
          disabled={loading}
        >
          {loading ? (
            <span className="auth-spinner" />
          ) : (
            "Đăng ký"
          )}
        </button>
      </form>

      {/* Footer */}
      <p className="auth-footer">
        Đã có tài khoản?{" "}
        <Link href="/login" className="auth-link" id="goto-login">
          Đăng nhập
        </Link>
      </p>
    </div>
  );
}
