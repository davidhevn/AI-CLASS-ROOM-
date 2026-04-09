import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Đăng nhập | AI Class Room",
  description: "Đăng nhập vào hệ thống AI Class Room để bắt đầu học tập và giảng dạy",
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="auth-layout">
      {/* Animated background */}
      <div className="auth-bg">
        <div className="auth-bg-orb auth-bg-orb--1" />
        <div className="auth-bg-orb auth-bg-orb--2" />
        <div className="auth-bg-orb auth-bg-orb--3" />
      </div>

      {/* Content */}
      <div className="auth-content">
        {children}
      </div>
    </div>
  );
}
