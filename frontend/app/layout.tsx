import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Class Room – Nền tảng học tập AI thông minh",
  description:
    "Hệ thống AI hỗ trợ dạy-học tích hợp Video Lip-sync, sinh câu hỏi Bloom Taxonomy và RAG Chatbot",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
