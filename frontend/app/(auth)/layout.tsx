import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Đăng nhập | AI Class Room",
  description: "Đăng nhập vào hệ thống AI Class Room",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
