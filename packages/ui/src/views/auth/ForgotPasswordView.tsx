"use client";

import { Button, Input, Text } from "@notebooklm/ui";
import { Link, useLocale } from "@notebooklm/ui/contexts";
import { useState } from "react";
import { AuthShell } from "./AuthShell";

export function ForgotPasswordView() {
  const { locale } = useLocale();
  const en = locale === "en";
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (email) {
      setSubmitted(true);
    }
  }

  return (
    <AuthShell
      title={en ? "Reset password" : "Khôi phục mật khẩu"}
      subtitle={
        en
          ? "Enter your email to receive password reset instructions."
          : "Nhập email của bạn để nhận hướng dẫn đặt lại mật khẩu."
      }
      altHref="/auth/sign-in"
      altLabel={en ? "Back to sign in" : "Quay lại đăng nhập"}
    >
      {submitted ? (
        <div className="space-y-4 text-center py-4">
          <div className="w-12 h-12 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
            ✓
          </div>
          <Text className="text-sm text-fg-muted">
            {en ? (
              <>
                If an account for{" "}
                <span className="font-semibold text-fg">{email}</span> exists in
                our system, password reset instructions have been sent to your
                inbox.
              </>
            ) : (
              <>
                Nếu tài khoản{" "}
                <span className="font-semibold text-fg">{email}</span> tồn tại
                trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi đến hộp
                thư của bạn.
              </>
            )}
          </Text>
          <Link
            href="/auth/sign-in"
            className="inline-block mt-4 text-sm font-medium text-fg-accent hover:underline"
          >
            {en ? "← Back to Sign in" : "← Quay lại trang Đăng nhập"}
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-fg mb-1.5"
            >
              {en ? "Account email" : "Email tài khoản"}
            </label>
            <Input
              id="email"
              type="email"
              required
              placeholder="you@domain.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              size="lg"
            />
          </div>

          <Button type="submit" size="lg" className="w-full">
            {en ? "Send password reset link" : "Gửi yêu cầu đặt lại mật khẩu"}
          </Button>

          <div className="text-center">
            <Link
              href="/auth/sign-in"
              className="text-xs font-medium text-fg-muted hover:text-fg transition-colors"
            >
              {en
                ? "← Remembered your password? Sign in"
                : "← Nhớ mật khẩu rồi? Đăng nhập ngay"}
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
