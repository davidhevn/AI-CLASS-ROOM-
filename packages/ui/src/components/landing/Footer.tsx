"use client";

import { Link } from "@notebooklm/ui/contexts";
import { BrandLogo } from "../BrandLogo";
import { useState } from "react";

export function Footer() {
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterMessage, setNewsletterMessage] = useState("");

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail) return;
    setNewsletterMessage(
      "Cảm ơn bạn đã quan tâm! Kênh nhận bản tin đang được kết nối trong phiên bản chính thức."
    );
    setNewsletterEmail("");
  };

  const currentYear = new Date().getFullYear();

  return (
    <footer
      className="relative z-10 text-slate-200 border-t border-[#1c4169] bg-gradient-to-br from-[#07172f] via-[#051124] to-[#020a1a]"
      aria-label="Thông tin cuối trang"
      style={{
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      <div className="max-w-[1320px] mx-auto px-6 sm:px-8 lg:px-10 py-16 lg:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-14 border-b border-[#1c4169]/80">
          {/* Brand Info (Cols 1-4) */}
          <div className="lg:col-span-4 space-y-4">
            <Link href="/" className="inline-block hover:opacity-90 transition-opacity">
              <BrandLogo variant="horizontal" theme="dark" size={42} />
            </Link>
            <p className="text-sm leading-relaxed text-slate-400 max-w-sm">
              Nền tảng học tập ứng dụng AI toàn diện: tự động tạo bài giảng video lip-sync, sinh ngân hàng câu hỏi theo Bloom, chấm điểm tự động và hỗ trợ học tập theo ngữ cảnh.
            </p>
            <div className="flex items-center gap-3 pt-2" aria-label="Mạng xã hội">
              <a
                href="https://github.com/davidhevn/notebooklm-web"
                target="_blank"
                rel="noreferrer"
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-400 border border-white/10 hover:border-cyan-500/40 flex items-center justify-center transition-all"
                title="GitHub"
                aria-label="GitHub"
              >
                <span className="material-symbols-outlined text-[18px]">code</span>
              </a>
              <a
                href="#"
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-400 border border-white/10 hover:border-cyan-500/40 flex items-center justify-center transition-all"
                title="YouTube"
                aria-label="YouTube"
              >
                <span className="material-symbols-outlined text-[18px]">play_circle</span>
              </a>
              <a
                href="#"
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-cyan-500/20 text-slate-400 hover:text-cyan-400 border border-white/10 hover:border-cyan-500/40 flex items-center justify-center transition-all"
                title="Cộng đồng"
                aria-label="Cộng đồng"
              >
                <span className="material-symbols-outlined text-[18px]">forum</span>
              </a>
            </div>
          </div>

          {/* Sản phẩm (Col 5-6) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              Sản phẩm
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <Link href="#features" className="hover:text-cyan-300 transition-colors">
                  Tính năng cốt lõi
                </Link>
              </li>
              <li>
                <Link href="/notebooks" className="hover:text-cyan-300 transition-colors">
                  Video Studio
                </Link>
              </li>
              <li>
                <Link href="/notebooks" className="hover:text-cyan-300 transition-colors">
                  Ngân hàng câu hỏi
                </Link>
              </li>
              <li>
                <Link href="/auth/sign-in" className="hover:text-cyan-300 transition-colors">
                  Lớp học của tôi
                </Link>
              </li>
            </ul>
          </div>

          {/* Giải pháp & Hỗ trợ (Col 7-8) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              Giải pháp
            </h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <span className="hover:text-cyan-300 transition-colors cursor-pointer">
                  Giảng viên & Đào tạo
                </span>
              </li>
              <li>
                <span className="hover:text-cyan-300 transition-colors cursor-pointer">
                  Sinh viên & Học viên
                </span>
              </li>
              <li>
                <span className="hover:text-cyan-300 transition-colors cursor-pointer">
                  Tích hợp LMS (Moodle)
                </span>
              </li>
              <li>
                <Link href="#faq" className="hover:text-cyan-300 transition-colors">
                  Hỏi đáp thường gặp
                </Link>
              </li>
            </ul>
          </div>

          {/* Bản tin & Đăng ký (Col 9-12) */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              Nhận bản tin cập nhật
            </h3>
            <p className="text-sm text-slate-400">
              Cập nhật các mô hình AI mới nhất, tính năng sinh bài giảng và bài tập thông minh.
            </p>
            <form onSubmit={handleNewsletterSubmit} className="space-y-2 pt-1">
              <div className="flex gap-2">
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Nhập email của bạn..."
                  required
                  className="flex-1 bg-[#102849]/90 border border-[#2d517a] focus:border-cyan-400 focus:outline-none rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 shadow-inner"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-400 hover:from-blue-500 hover:to-teal-300 text-white font-semibold text-sm shadow-md transition-all shrink-0 cursor-pointer"
                >
                  Đăng ký
                </button>
              </div>
              {newsletterMessage && (
                <p className="text-xs text-cyan-300 animate-fadeIn pt-1">
                  {newsletterMessage}
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span>© {currentYear} AI Class Room. All rights reserved.</span>
            <span>•</span>
            <span className="text-cyan-400/80 font-mono">Bản quyền đề tài ICTU</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#" className="hover:text-cyan-300 transition-colors">
              Điều khoản
            </a>
            <a href="#" className="hover:text-cyan-300 transition-colors">
              Chính sách bảo mật
            </a>
            <a href="#" className="hover:text-cyan-300 transition-colors">
              Tiêu chuẩn Bloom
            </a>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-950/40 border border-cyan-800/40 text-[11px] text-cyan-300 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              Tiếng Việt
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
