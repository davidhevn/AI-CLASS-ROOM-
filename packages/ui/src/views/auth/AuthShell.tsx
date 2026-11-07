"use client";

import { Heading, Text } from "@notebooklm/ui";
import { Link, useLocale } from "@notebooklm/ui/contexts";
import { BrandLogo } from "../../components/BrandLogo";

type Props = {
  children: React.ReactNode;
  title: string;
  subtitle: string;
  altHref: string;
  altLabel: string;
  quote?: {
    text: string;
    author: string;
    role: string;
  };
};

export function AuthShell({
  children,
  title,
  subtitle,
  altHref,
  altLabel,
  quote,
}: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const defaultQuote = en
    ? {
        text: "From course PDFs and slides, lecturers can create captioned video lessons, Bloom-aligned question banks, and Moodle XML assessments.",
        author: "AI Class Room",
        role: "Video lessons · Bloom questions · Cited Q&A",
      }
    : {
        text: "Từ giáo trình PDF và slide bài giảng, giảng viên có thể tự động biên soạn video bài giảng có phụ đề, sinh ngân hàng câu hỏi theo thang Bloom và xuất đề chuẩn Moodle XML.",
        author: "Không gian Lớp học AI",
        role: "Video bài giảng · Câu hỏi Bloom · Hỏi–đáp có trích dẫn",
      };
  const activeQuote = quote ?? defaultQuote;
  return (
    <div className="min-h-screen flex bg-canvas text-fg">
      {/* Left — form */}
      <main
        id="main-content"
        className="flex-1 flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-16 xl:px-24"
      >
        <div className="w-full max-w-md mx-auto">
          <div className="flex items-center justify-between mb-14">
            <Link
              href="/"
              className="flex items-center gap-2.5 group"
              aria-label="AI Class Room"
            >
              <BrandLogo variant="horizontal" size="sm" />
            </Link>
            <Link
              href={altHref}
              className="text-sm font-medium text-fg-accent hover:opacity-80 transition-opacity"
            >
              {altLabel}
            </Link>
          </div>

          <div className="mb-10">
            <Heading level="h2" weight="semibold" className="mb-3">
              {title}
            </Heading>
            <Text variant="body" tone="secondary">
              {subtitle}
            </Text>
          </div>

          {children}
        </div>
      </main>

      {/* Right — quote panel. Pinned dark for dramatic split-screen,
          regardless of pack/tone. Token consumers inside can still
          flip if needed but the canvas + accent here are intentional. */}
      <div className="hidden lg:flex flex-1 bg-[#0a0a0a] text-white p-16 flex-col justify-between relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <div className="pointer-events-none absolute -top-20 -right-20 w-[40rem] h-[40rem] bg-accent/15 blur-[120px] rounded-full" />
        <div className="pointer-events-none absolute bottom-0 left-0 w-[30rem] h-[30rem] bg-accent/10 blur-[100px] rounded-full" />

        <div className="relative flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-zinc-400">
          <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
          {en ? "AI Class Room — Intelligent teaching and learning" : "AI Class Room — Nền tảng học tập & giảng dạy thông minh"}
        </div>

        <div className="relative max-w-md">
          <span className="material-symbols-outlined text-5xl text-zinc-500 mb-6 block">
            format_quote
          </span>
          <blockquote className="text-2xl md:text-3xl font-medium leading-snug tracking-tight mb-8 text-balance">
            {activeQuote.text}
          </blockquote>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center text-sm font-semibold text-fg-on-accent">
              {activeQuote.author
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)}
            </div>
            <div>
              <p className="font-semibold">{activeQuote.author}</p>
              <p className="text-sm text-zinc-400">{activeQuote.role}</p>
            </div>
          </div>
        </div>

        <div className="relative flex items-center justify-between text-xs text-zinc-500">
          <span>© AI Class Room</span>
          <span>{en ? "Supporting university teaching and learning" : "Hỗ trợ giảng dạy & học tập đại học"}</span>
        </div>
      </div>
    </div>
  );
}
