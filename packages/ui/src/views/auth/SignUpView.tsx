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

export function SignUpView() {
  const router = useRouter();
  const auth = useAuth();
  const { locale } = useLocale();
  const en = locale === "en";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (submitted && auth.status === "authenticated") {
      const role = getAuthRole(auth.user);
      router.replace(role === "student" ? "/student" : "/teacher");
    }
  }, [submitted, auth.status, auth.user, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const res = await auth.signUp({ email, password, name });
    setLoading(false);
    if (res.error) {
      setErr(
        res.error ||
          (en
            ? "Couldn't create your account. Please check the information and try again."
            : "Không thể tạo tài khoản. Vui lòng kiểm tra lại thông tin."),
      );
      return;
    }
    setSubmitted(true);
  }

  return (
    <AuthShell
      title={en ? "Create an account" : "Tạo tài khoản"}
      subtitle={en ? "Start teaching and learning smarter with AI Class Room." : "Bắt đầu giảng dạy và học tập thông minh với AI Class Room."}
      altHref="/auth/sign-in"
      altLabel={en ? "Sign in" : "Đăng nhập"}
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-fg mb-1.5"
          >
            {en ? "Full name" : "Họ và tên"}
          </label>
          <Input
            id="name"
            required
              placeholder={en ? "Jane Doe" : "Nguyễn Văn A"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            size="lg"
          />
        </div>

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
          <label
            htmlFor="password"
            className="block text-sm font-medium text-fg mb-1.5"
          >
            {en ? "Password" : "Mật khẩu"}
          </label>
          <Input
            id="password"
            type="password"
            required
            minLength={8}
            placeholder={en ? "At least 8 characters" : "Tối thiểu 8 ký tự"}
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
          {loading ? (en ? "Creating account..." : "Đang tạo tài khoản...") : en ? "Create account" : "Đăng ký tài khoản"}
        </Button>

        <Text variant="body" tone="muted" className="text-xs text-center">
          {en
            ? "By continuing, you agree to the usage rules and learning-data privacy policy of AI Class Room."
            : "Bằng việc tiếp tục, bạn đồng ý tuân thủ quy định sử dụng và bảo mật dữ liệu học tập của AI Class Room."}
        </Text>
      </form>

      <Text
        variant="body"
        tone="secondary"
        className="mt-10 text-center text-sm"
      >
        {en ? "Already have an account?" : "Đã có tài khoản?"}{" "}
        <Link
          href="/auth/sign-in"
          className="font-semibold text-fg-accent hover:opacity-80 transition-opacity"
        >
          {en ? "Sign in" : "Đăng nhập ngay"}
        </Link>
      </Text>
    </AuthShell>
  );
}
