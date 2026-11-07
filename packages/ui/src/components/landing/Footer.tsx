"use client";

import { Link } from "@notebooklm/ui/contexts";
import { BrandLogo } from "../BrandLogo";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      className="relative z-10 text-slate-200 border-t border-[#1c4169] bg-gradient-to-br from-[#07172f] via-[#051124] to-[#020a1a]"
      style={{
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      <div className="max-w-[1320px] mx-auto px-6 sm:px-8 lg:px-10 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12 border-b border-[#1c4169]/80">
          {/* Brand Info (Cols 1-4) */}
          <div className="lg:col-span-4 space-y-4">
            <Link
              href="/"
              className="inline-block hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 rounded"
            >
              <BrandLogo variant="horizontal" theme="dark" size={42} />
            </Link>
            <p className="text-sm leading-relaxed text-slate-300 max-w-sm">
              Nền tảng hỗ trợ giảng dạy và học tập ứng dụng AI: tạo video bài
              giảng có phụ đề, quản lý học liệu, xây dựng ngân hàng câu hỏi theo
              thang Bloom, chấm điểm tự động và xuất chuẩn Moodle.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-xs text-slate-300">
                <span className="material-symbols-outlined text-[14px] text-cyan-400">
                  school
                </span>
                Thang nhận thức Bloom
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-xs text-slate-300">
                <span className="material-symbols-outlined text-[14px] text-cyan-400">
                  extension
                </span>
                Moodle XML &amp; GIFT
              </span>
            </div>
          </div>

          {/* Sản phẩm (Col 5-6) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              Sản phẩm
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link
                  href="#features"
                  className="hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded"
                >
                  Hỏi–đáp học liệu
                </Link>
              </li>
              <li>
                <Link
                  href="/notebooks"
                  className="hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded"
                >
                  Video bài giảng
                </Link>
              </li>
              <li>
                <Link
                  href="/notebooks"
                  className="hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded"
                >
                  Ngân hàng câu hỏi
                </Link>
              </li>
              <li>
                <Link
                  href="/auth/sign-in"
                  className="hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded"
                >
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
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link
                  href="#solutions"
                  className="hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded"
                >
                  Giảng viên &amp; Đào tạo
                </Link>
              </li>
              <li>
                <Link
                  href="#features"
                  className="hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded"
                >
                  Sinh viên &amp; Học viên
                </Link>
              </li>
              <li>
                <Link
                  href="#about"
                  className="hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded"
                >
                  Tích hợp LMS (Moodle)
                </Link>
              </li>
              <li>
                <Link
                  href="#faq"
                  className="hover:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded"
                >
                  Câu hỏi thường gặp
                </Link>
              </li>
            </ul>
          </div>

          {/* Thông tin cập nhật (Col 9-12) */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
              Bản tin &amp; Cập nhật
            </h3>
            <div className="rounded-xl bg-[#102849]/70 border border-[#2d517a]/80 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <span className="material-symbols-outlined text-[16px]">
                  info
                </span>
                <span>Tính năng nhận bản tin đang được hoàn thiện</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-300">
                Các cập nhật về công cụ soạn giảng, ngân hàng câu hỏi Bloom và
                xuất dữ liệu Moodle được tích hợp trực tiếp trong không gian lớp
                học của bạn.
              </p>
              <div className="pt-1">
                <Link
                  href="/auth/sign-up"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:text-cyan-200 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded"
                >
                  <span>Bắt đầu sử dụng ngay</span>
                  <span className="material-symbols-outlined text-[14px]">
                    arrow_forward
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span>© {currentYear} AI Class Room.</span>
            <span aria-hidden="true">•</span>
            <span className="text-cyan-400/90 font-mono">
              Đề tài nghiên cứu &amp; ứng dụng EdTech
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <span className="text-slate-400">
              Điều khoản &amp; Bảo mật: Sắp ra mắt
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-950/50 border border-cyan-800/50 text-[11px] text-cyan-300 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
              Tiếng Việt
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
