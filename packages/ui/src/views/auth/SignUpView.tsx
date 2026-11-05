"use client";

import { Button, Input, Text } from "@notebooklm/ui";
import { Link, useAuth, useRouter } from "@notebooklm/ui/contexts";
import { useEffect, useState } from "react";
import { AuthShell } from "./AuthShell";

export function SignUpView() {
  const router = useRouter();
  const auth = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (submitted && auth.status === "authenticated") {
      router.replace("/notebooks");
    }
  }, [submitted, auth.status, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    const res = await auth.signUp({ email, password, name });
    setLoading(false);
    if (res.error) {
      setErr(res.error ?? "Could not create your account.");
      return;
    }
    setSubmitted(true);
  }

  return (
    <AuthShell
      title="Tạo tài khoản"
      subtitle="Bắt đầu học tập và nghiên cứu thông minh với AI Class Room."
      altHref="/auth/sign-in"
      altLabel="Đăng nhập"
      quote={{
        text: "AI Class Room đã thay đổi hoàn toàn cách tôi chuẩn bị bài giảng và tương tác tài liệu học thuật cùng người học.",
        author: "TS. Nguyễn Minh Hoàng",
        role: "Giảng viên & Nhà nghiên cứu EdTech",
      }}
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-fg mb-1.5"
          >
            Họ và tên
          </label>
          <Input
            id="name"
            required
            placeholder="Nguyễn Văn A"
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
            Mật khẩu
          </label>
          <Input
            id="password"
            type="password"
            required
            minLength={8}
            placeholder="Tối thiểu 8 ký tự"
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
          {loading ? "Đang tạo tài khoản..." : "Đăng ký tài khoản"}
        </Button>

        <Text variant="body" tone="muted" className="text-xs text-center">
          Bằng việc tiếp tục, bạn đồng ý với{" "}
          <Link href="/terms" className="underline underline-offset-2">
            Điều khoản sử dụng
          </Link>{" "}
          và{" "}
          <Link href="/privacy" className="underline underline-offset-2">
            Chính sách bảo mật
          </Link>{" "}
          của AI Class Room.
        </Text>
      </form>

      <Text
        variant="body"
        tone="secondary"
        className="mt-10 text-center text-sm"
      >
        Đã có tài khoản?{" "}
        <Link
          href="/auth/sign-in"
          className="font-semibold text-fg-accent hover:opacity-80 transition-opacity"
        >
          Đăng nhập ngay
        </Link>
      </Text>
    </AuthShell>
  );
}
