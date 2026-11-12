"use client";

import { Button, Input, Text } from "@notebooklm/ui";
import {
  getAuthRole,
  Link,
  useAuth,
  useLocale,
  useRouter,
} from "@notebooklm/ui/contexts";
import { useEffect, useState } from "react";
import { AuthShell } from "./AuthShell";

export function SignInView() {
  const router = useRouter();
  const auth = useAuth();
  const { locale } = useLocale();
  const en = locale === "en";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (submitted && auth.status === "authenticated") {
      const nextParam =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      if (nextParam?.startsWith("/") && !nextParam.startsWith("//")) {
        router.replace(nextParam);
        return;
      }
      const role = getAuthRole(auth.user);
      router.replace(role === "student" ? "/student" : "/teacher");
    }
  }, [submitted, auth.status, auth.user, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const res = await auth.signIn({ email, password });
    setLoading(false);
    if (res.error) {
      setErr(res.error ?? (en ? "Incorrect email or password." : "Email hoặc mật khẩu không chính xác."));
      return;
    }
    setSubmitted(true);
  }

  return (
    <AuthShell
      title={en ? "Sign in" : "Đăng nhập"}
      subtitle={en ? "Welcome back to AI Class Room." : "Chào mừng bạn quay trở lại với AI Class Room."}
      altHref="/auth/sign-up"
      altLabel={en ? "Create an account" : "Tạo tài khoản mới"}
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-fg mb-1.5"
          >
            Email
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

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="password"
              className="block text-sm font-medium text-fg"
            >
              {en ? "Password" : "Mật khẩu"}
            </label>
            <Link
              href="/auth/forgot-password"
              className="text-sm font-medium text-fg-accent hover:opacity-80 transition-opacity"
            >
              {en ? "Forgot password?" : "Quên mật khẩu?"}
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            size="lg"
          />
        </div>

        {err && (
          <div className="rounded-input bg-danger/10 border border-danger/30 text-danger px-3 py-2 text-sm">
            {err}
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={loading}
          className="w-full"
        >
          {loading ? (en ? "Signing in..." : "Đang đăng nhập...") : en ? "Sign in" : "Đăng nhập"}
        </Button>
      </form>

      <Text
        variant="body"
        tone="secondary"
        className="mt-10 text-center text-sm"
      >
        {en ? "New to AI Class Room?" : "Chưa có tài khoản?"}{" "}
        <Link
          href="/auth/sign-up"
          className="font-semibold text-fg-accent hover:opacity-80 transition-opacity"
        >
          {en ? "Create a free account" : "Đăng ký miễn phí"}
        </Link>
      </Text>
    </AuthShell>
  );
}
