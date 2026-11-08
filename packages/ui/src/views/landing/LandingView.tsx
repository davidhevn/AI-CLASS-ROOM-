"use client";

import { ConstellationBackground } from "@notebooklm/ui/components/landing/ConstellationBackground";
import { Footer } from "@notebooklm/ui/components/landing/Footer";
import { useTheme } from "@notebooklm/ui/components/ThemeProvider";
import { ThemeToggle } from "@notebooklm/ui/components/ThemeToggle";
import { Link } from "@notebooklm/ui/contexts";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLogo } from "../../components/BrandLogo";

/* ------------------------------------------------------------------ */
/* Data                                                                 */
/* ------------------------------------------------------------------ */

const ROTATING_WORDS = [
  "video bài giảng lip-sync.",
  "ngân hàng câu hỏi Bloom.",
  "chấm điểm tự động.",
  "hỏi–đáp trích mốc video.",
  "xuất chuẩn LMS Moodle.",
];

const MARQUEE_ROW_1 = [
  "VIDEO BÀI GIẢNG AI",
  "GIẢNG VIÊN LIP-SYNC",
  "THANG NHẬN THỨC BLOOM",
  "CHẤM ĐIỂM TỰ ĐỘNG",
  "HỎI ĐÁP NGỮ CẢNH",
  "TRÍCH DẪN MỐC VIDEO",
  "MOODLE XML EXPORT",
  "ĐỊNH DẠNG GIFT",
  "SƠ ĐỒ TƯ DUY",
  "THẺ GHI NHỚ",
];

const MARQUEE_ROW_2 = [
  "QUẢN LÝ HỌC LIỆU",
  "GIÁO TRÌNH PDF & DOCX",
  "SLIDE BÀI GIẢNG",
  "MA TRẬN ĐỀ KIỂM TRA",
  "PHỤ ĐỀ WEBVTT & SRT",
  "NHẬN XÉT TỰ LUẬN",
  "BẢO MẬT WATERMARK",
  "THEO DÕI TIẾN ĐỘ",
  "HƯỚNG DẪN ÔN TẬP",
  "LỚP HỌC THÔNG MINH",
];

const PRODUCT_PILLARS = [
  {
    icon: "library_books",
    badge: "Đa định dạng",
    title: "Quản lý học liệu tập trung",
    desc: "Tải lên giáo trình PDF, tài liệu Word, bài giảng Slide, văn bản hoặc liên kết tham khảo cho từng môn học.",
  },
  {
    icon: "smart_display",
    badge: "WebVTT & SRT",
    title: "Video bài giảng & Phụ đề",
    desc: "Tự động chuyển đổi tài liệu thành kịch bản thuyết giảng, đồng bộ hình đại diện giảng viên và phụ đề.",
  },
  {
    icon: "school",
    badge: "6 mức độ Bloom",
    title: "Ngân hàng câu hỏi chuẩn hoá",
    desc: "Sinh câu hỏi trắc nghiệm và tự luận phân bổ từ Nhớ, Hiểu đến Vận dụng, Phân tích, Đánh giá, Sáng tạo.",
  },
  {
    icon: "extension",
    badge: "Moodle XML & GIFT",
    title: "Chấm điểm & Xuất chuẩn LMS",
    desc: "Chấm tự động kèm giải thích chi tiết cho sinh viên và hỗ trợ xuất gói câu hỏi tương thích hệ thống Moodle.",
  },
];

const RAG_ROWS = [
  {
    icon: "search",
    color: "var(--landing-pop)",
    tagClass: "t-pop",
    tag: "CÂU HỎI",
    text: '"Hãy giải thích chuẩn hoá dữ liệu cấp 3 (3NF)"',
    delay: 0,
  },
  {
    icon: "alt_route",
    color: "var(--landing-teal)",
    tagClass: "t-teal",
    tag: "ĐỐI CHIẾU",
    text: "Tìm trong Chương 3 & Slide bài giảng",
    delay: 200,
  },
  {
    icon: "filter_alt",
    color: "var(--landing-amber)",
    tagClass: "t-amber",
    tag: "CHỌN LỌC",
    text: "Xếp hạng các đoạn định nghĩa & ví dụ sát nhất",
    delay: 400,
  },
  {
    icon: "verified",
    color: "#34d399",
    tagClass: "t-green",
    tag: "TRÍCH DẪN",
    text: "Gắn kèm số thứ tự nguồn & mốc video [04:15]",
    delay: 600,
  },
];

const GANTT_ROWS = [
  {
    label: "TÀI LIỆU",
    color: "var(--landing-teal)",
    w: "40%",
    note: "PDF/Word",
  },
  {
    label: "KỊCH BẢN",
    color: "var(--landing-blue)",
    w: "65%",
    note: "Slide/Audio",
  },
  {
    label: "THANG BLOOM",
    color: "var(--landing-amber)",
    w: "80%",
    note: "6 mức độ",
  },
  {
    label: "KHỬ TRÙNG",
    color: "var(--landing-rose)",
    w: "55%",
    note: "Ngữ nghĩa",
  },
  {
    label: "CHẤM ĐIỂM",
    color: "var(--landing-purple)",
    w: "75%",
    note: "Nhận xét",
  },
  { label: "XUẤT LMS", color: "#34d399", w: "90%", note: "Moodle XML" },
];

const TOOLS = [
  {
    icon: "smart_display",
    label: "Video bài giảng",
    color: "#f43f5e",
    preview: "Kịch bản · Giảng viên AI · Phụ đề",
    span: false,
  },
  {
    icon: "school",
    label: "Ngân hàng câu hỏi Bloom",
    color: "#10b981",
    preview: "6 mức độ · Khử trùng lặp",
    span: false,
  },
  {
    icon: "quiz",
    label: "Đề kiểm tra & Chấm điểm",
    color: "#fb923c",
    preview: "Trắc nghiệm & Tự luận · Phản hồi",
    span: false,
  },
  {
    icon: "menu_book",
    label: "Hướng dẫn ôn tập",
    color: "var(--landing-blue)",
    preview: "Khái niệm trọng tâm · Câu hỏi ôn",
    span: false,
  },
  {
    icon: "account_tree",
    label: "Sơ đồ tư duy",
    color: "#818cf8",
    preview: "Cây kiến thức · Bấm để khám phá",
    span: false,
  },
  {
    icon: "style",
    label: "Thẻ ghi nhớ (Flashcards)",
    color: "#f472b6",
    preview: "Lật thẻ · Ôn thuật ngữ",
    span: false,
  },
  {
    icon: "description",
    label: "Tài liệu tóm tắt & Xuất chuẩn Moodle XML",
    color: "#34d399",
    preview: "Tóm tắt chương · Định dạng Moodle XML & GIFT",
    span: true,
  },
];

const FAQ_ITEMS = [
  {
    q: "Hệ thống hỗ trợ những định dạng tài liệu học tập nào?",
    a: "Giảng viên và sinh viên có thể tải lên giáo trình PDF, tài liệu Word (DOCX), bài giảng PowerPoint (PPTX), tệp văn bản thuần túy, ghi chú trực tiếp hoặc thêm liên kết trang web học thuật vào từng lớp học.",
  },
  {
    q: "Video bài giảng AI và phụ đề được tạo ra như thế nào?",
    a: "Từ tài liệu nguồn của lớp học, Video Lecture Studio tự động tổng hợp kịch bản theo từng phân đoạn slide, kết hợp giọng đọc AI, đồng bộ khẩu hình hình đại diện giảng viên (lip-sync) và xuất kèm phụ đề chuẩn WebVTT/SRT.",
  },
  {
    q: "Ngân hàng câu hỏi phân loại theo thang nhận thức Bloom hoạt động ra sao?",
    a: "Hệ thống cho phép cấu hình số lượng câu hỏi theo 6 mức độ của thang Bloom (Nhớ, Hiểu, Vận dụng, Phân tích, Đánh giá, Sáng tạo), đồng thời kiểm tra độ tương đồng ngữ nghĩa để hạn chế trùng lặp khi rút đề kiểm tra.",
  },
  {
    q: "Hệ thống hỗ trợ chấm điểm tự động cho những loại câu hỏi nào?",
    a: "AI Class Room hỗ trợ chấm điểm tức thì cho cả câu hỏi trắc nghiệm nhiều lựa chọn và câu hỏi trả lời ngắn/tự luận cơ bản dựa trên đáp án chuẩn và rubric, kèm theo nhận xét chi tiết giúp người học hiểu rõ phần kiến thức còn thiếu.",
  },
  {
    q: "Làm thế nào để đưa ngân hàng câu hỏi sang hệ thống LMS Moodle?",
    a: "Trong giao diện Ngân hàng câu hỏi của từng lớp học, giảng viên có thể chọn xuất toàn bộ câu hỏi hoặc đề kiểm tra ra tệp định dạng Moodle XML hoặc GIFT để nhập (import) trực tiếp vào ngân hàng câu hỏi của Moodle.",
  },
];

const DEMO_AI_HTML =
  'Một quan hệ đạt <strong>chuẩn 3NF</strong> khi đã ở dạng 2NF và mọi thuộc tính không khoá đều không phụ thuộc bắc cầu vào khoá chính <span class="d-cite">1</span><span class="d-cite">2</span>. Ví dụ: tách bảng <strong>SinhVien_Khoa</strong> để loại bỏ phụ thuộc bắc cầu giữa <em>Mã Khoa</em> và <em>Tên Khoa</em>, xem minh hoạ tại mốc video <strong>[04:15]</strong> <span class="d-cite">3</span>.<span class="d-cursor"></span>';

const PIPELINE_STEPS = [
  {
    text: "✓ Phân tích câu hỏi & mở rộng thuật ngữ chuyên ngành",
    cls: "done",
    delay: 800,
  },
  {
    text: "✓ Truy xuất đoạn học liệu từ Chương 3 — Cơ sở dữ liệu",
    cls: "done",
    delay: 1400,
  },
  {
    text: "✓ Đối chiếu kịch bản video & slide bài giảng",
    cls: "done",
    delay: 2000,
  },
  {
    text: "● Đang tổng hợp câu trả lời kèm trích dẫn nguồn...",
    cls: "active",
    delay: 2400,
  },
];

/* ------------------------------------------------------------------ */
/* Component                                                            */
/* ------------------------------------------------------------------ */

export function LandingView() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Hero rotating words
  const [wordIndex, setWordIndex] = useState(0);
  const [prevWordIndex, setPrevWordIndex] = useState<number | null>(null);
  const rotateRef = useRef<HTMLSpanElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  // Scroll state
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackTop, setShowBackTop] = useState(false);

  // Cursor glow
  const cursorGlowRef = useRef<HTMLDivElement>(null);

  // Typing animation
  const aiMsgRef = useRef<HTMLDivElement>(null);
  const pipelineRef = useRef<HTMLDivElement>(null);

  // Waveform
  const waveBarsRef = useRef<HTMLDivElement>(null);
  const [waveIsPlaying, setWaveIsPlaying] = useState(false);
  const waveProgressRef = useRef(0);
  const waveFillRef = useRef<HTMLDivElement>(null);
  const waveThumbRef = useRef<HTMLDivElement>(null);
  const waveTimeRef = useRef<HTMLSpanElement>(null);
  const waveIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => setMounted(true), []);

  /* --- Scroll handling --- */
  useEffect(() => {
    function onScroll() {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(h > 0 ? (window.scrollY / h) * 100 : 0);
      setScrolled(window.scrollY > 50);
      setShowBackTop(window.scrollY > 600);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  /* --- Cursor glow --- */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    function onMove(e: MouseEvent) {
      if (cursorGlowRef.current) {
        cursorGlowRef.current.style.left = `${e.clientX}px`;
        cursorGlowRef.current.style.top = `${e.clientY}px`;
      }
    }
    document.addEventListener("mousemove", onMove);
    return () => document.removeEventListener("mousemove", onMove);
  }, []);

  /* --- Hero rotating words (Desktop only, respects prefers-reduced-motion) --- */
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (rotateRef.current && wordRefs.current[0]) {
      const el = wordRefs.current[0];
      if (el) {
        rotateRef.current.style.width = `${el.offsetWidth}px`;
      }
    }

    if (prefersReduced) return;

    const iv = setInterval(() => {
      if (window.innerWidth < 640) return;
      setWordIndex((prev) => {
        setPrevWordIndex(prev);
        const next = (prev + 1) % ROTATING_WORDS.length;
        if (rotateRef.current && wordRefs.current[next]) {
          const el = wordRefs.current[next];
          if (el) {
            const origStyle = el.style.cssText;
            el.style.cssText =
              "position:absolute;visibility:hidden;opacity:1;transform:none;white-space:nowrap";
            const width = el.offsetWidth;
            el.style.cssText = origStyle;
            rotateRef.current.style.width = `${width}px`;
          }
        }
        setTimeout(() => setPrevWordIndex(null), 1200);
        return next;
      });
    }, 4500);
    return () => clearInterval(iv);
  }, []);

  /* --- Typing animation --- */
  useEffect(() => {
    const msg = aiMsgRef.current;
    const pipe = pipelineRef.current;
    if (!msg || !pipe) return;

    pipe.innerHTML = "";
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReduced) {
      msg.innerHTML = DEMO_AI_HTML;
      for (let i = 0; i < PIPELINE_STEPS.length; i++) {
        const s = PIPELINE_STEPS[i];
        const sp = document.createElement("span");
        sp.className =
          s.cls === "done"
            ? "text-[var(--landing-pop)]"
            : "text-[var(--landing-purple)]";
        sp.textContent = s.text;
        if (i > 0) pipe.appendChild(document.createElement("br"));
        pipe.appendChild(sp);
      }
      return;
    }

    const timeouts: ReturnType<typeof setTimeout>[] = [];
    PIPELINE_STEPS.forEach((s, i) => {
      timeouts.push(
        setTimeout(() => {
          const sp = document.createElement("span");
          sp.className =
            s.cls === "done"
              ? "text-[var(--landing-pop)]"
              : "text-[var(--landing-purple)] animate-pulse";
          sp.innerHTML = s.text;
          sp.style.opacity = "0";
          sp.style.animation = "stepIn 0.3s ease forwards";
          if (i > 0) pipe.appendChild(document.createElement("br"));
          pipe.appendChild(sp);
        }, s.delay),
      );
    });

    let charIdx = 0;
    const htmlStr = DEMO_AI_HTML;
    function typeChar() {
      if (!msg) return;
      if (charIdx <= htmlStr.length) {
        let nextIdx = charIdx;
        if (htmlStr[charIdx] === "<") {
          nextIdx = htmlStr.indexOf(">", charIdx) + 1;
        } else {
          nextIdx = charIdx + 1;
        }
        msg.innerHTML = htmlStr.slice(0, nextIdx);
        charIdx = nextIdx;
        const delay =
          htmlStr[charIdx - 1] === ">" ? 5 : 25 + Math.random() * 18;
        timeouts.push(setTimeout(typeChar, delay));
      }
    }
    timeouts.push(setTimeout(typeChar, 2800));

    return () => {
      for (const t of timeouts) {
        clearTimeout(t);
      }
    };
  }, []);

  /* --- Waveform bars --- */
  useEffect(() => {
    const container = waveBarsRef.current;
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < 60; i++) {
      const b = document.createElement("div");
      b.className = "wave-bar";
      const h = Math.random() * 18 + 4;
      b.style.cssText = `--h:${h}px;height:${Math.random() * 8 + 2}px;animation-delay:${Math.random() * 1.2}s;animation-duration:${0.6 + Math.random() * 0.8}s;animation-play-state:paused;background:var(--landing-pop)`;
      container.appendChild(b);
    }
  }, []);

  /* --- Scroll reveal IntersectionObserver --- */
  useEffect(() => {
    if (!mounted) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) entry.target.classList.add("vis");
        }
      },
      { threshold: 0.06, rootMargin: "0px 0px -40px 0px" },
    );

    const els = document.querySelectorAll(
      ".landing-reveal,.step-card,.rag-row",
    );
    for (const el of els) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [mounted]);

  /* --- Gantt bar animation --- */
  useEffect(() => {
    if (!mounted) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.querySelectorAll(".gantt-bar-wrap").forEach((w, i) => {
            setTimeout(() => w.classList.add("vis"), i * 200);
          });
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.3 },
    );
    const els = document.querySelectorAll(".gantt-container");
    for (const el of els) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, [mounted]);

  /* --- RAG row animation --- */
  useEffect(() => {
    if (!mounted) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          for (const r of entry.target.querySelectorAll(".rag-row")) {
            const delay = Number.parseInt(
              (r as HTMLElement).dataset.delay || "0",
              10,
            );
            setTimeout(() => r.classList.add("vis"), delay);
          }
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.3 },
    );
    const els = document.querySelectorAll(".rag-col");
    for (const el of els) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, [mounted]);

  /* --- Wave play toggle --- */
  const toggleWave = useCallback(() => {
    const playing = !waveIsPlaying;
    setWaveIsPlaying(playing);
    if (waveBarsRef.current) {
      for (const b of waveBarsRef.current.querySelectorAll(".wave-bar")) {
        (b as HTMLElement).style.animationPlayState = playing
          ? "running"
          : "paused";
      }
    }
    if (playing) {
      waveIntervalRef.current = setInterval(() => {
        waveProgressRef.current += 0.2;
        if (waveProgressRef.current > 100) waveProgressRef.current = 0;
        const p = waveProgressRef.current;
        if (waveFillRef.current) waveFillRef.current.style.width = `${p}%`;
        if (waveThumbRef.current) waveThumbRef.current.style.left = `${p}%`;
        const s = Math.floor((p / 100) * 527);
        if (waveTimeRef.current) {
          const mins = Math.floor(s / 60);
          const secs = s % 60;
          waveTimeRef.current.textContent = `${mins}:${secs < 10 ? "0" : ""}${secs}`;
        }
      }, 200);
    } else if (waveIntervalRef.current) {
      clearInterval(waveIntervalRef.current);
    }
  }, [waveIsPlaying]);

  const isDark = mounted ? resolvedTheme === "dark" : true;

  return (
    <div
      data-surface="landing"
      data-theme={isDark ? "dark" : "light"}
      className="min-h-screen overflow-x-hidden landing-grain"
      style={{
        background: "var(--landing-bg)",
        color: "var(--landing-ink)",
        fontFamily: "'Inter', 'Plus Jakarta Sans', system-ui, sans-serif",
        transition: "background-color 0.3s, color 0.3s",
      }}
    >
      <ConstellationBackground />

      {/* Cursor glow */}
      <div
        ref={cursorGlowRef}
        aria-hidden="true"
        className="fixed w-[500px] h-[500px] rounded-full pointer-events-none z-[2] opacity-0 hover-parent-glow"
        style={{
          background:
            "radial-gradient(circle, var(--landing-pop-glow), transparent 70%)",
          transform: "translate(-50%, -50%)",
          transition: "opacity 0.3s",
        }}
      />

      {/* Scroll progress bar */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 h-[2px] z-[200]"
        style={{
          background: "var(--landing-pop)",
          width: `${scrollProgress}%`,
        }}
      />

      {/* Nav */}
      <header
        className="fixed top-0 left-0 right-0 z-[100] transition-colors duration-300"
        style={{
          borderBottom: "1px solid var(--landing-line)",
          backdropFilter: scrolled ? "blur(20px) saturate(1.6)" : "blur(8px)",
          background: scrolled
            ? "var(--landing-nav-bg-s)"
            : "var(--landing-nav-bg)",
        }}
      >
        <nav
          aria-label="Điều hướng chính"
          className="mx-auto flex items-center justify-between px-4 sm:px-6 md:px-10 h-[96px] max-w-[1400px]"
        >
          <Link
            href="/"
            className="flex items-center gap-2 hover:opacity-90 transition-opacity rounded"
            aria-label="Trang chủ AI Class Room"
          >
            <BrandLogo
              variant="horizontal"
              theme={isDark ? "dark" : "light"}
              size={80}
            />
          </Link>

          {/* Desktop navigation */}
          <div className="hidden md:flex items-center gap-1">
            <Link
              href="/"
              className="text-[13px] px-3.5 py-[7px] rounded-[6px] transition-colors font-medium hover:opacity-100 opacity-85"
              style={{ color: "var(--landing-ink)" }}
            >
              Trang chủ
            </Link>
            <Link
              href="#features"
              className="text-[13px] px-3.5 py-[7px] rounded-[6px] transition-colors font-medium hover:opacity-100 opacity-85"
              style={{ color: "var(--landing-ink)" }}
            >
              Tính năng
            </Link>
            <Link
              href="#solutions"
              className="text-[13px] px-3.5 py-[7px] rounded-[6px] transition-colors font-medium hover:opacity-100 opacity-85"
              style={{ color: "var(--landing-ink)" }}
            >
              Giải pháp
            </Link>
            <Link
              href="#about"
              className="text-[13px] px-3.5 py-[7px] rounded-[6px] transition-colors font-medium hover:opacity-100 opacity-85"
              style={{ color: "var(--landing-ink)" }}
            >
              Quy trình
            </Link>
            <Link
              href="#faq"
              className="text-[13px] px-3.5 py-[7px] rounded-[6px] transition-colors font-medium hover:opacity-100 opacity-85"
              style={{ color: "var(--landing-ink)" }}
            >
              Hỏi đáp
            </Link>
            <Link
              href="/auth/sign-in"
              className="text-[13px] px-3.5 py-[7px] rounded-[6px] transition-colors font-semibold hover:opacity-100 opacity-90"
              style={{ color: "var(--landing-ink)" }}
            >
              Đăng nhập
            </Link>
            <ThemeToggle className="!w-8 !h-8 !rounded-[6px]" />
            <Link
              href="/auth/sign-up"
              className="text-[13px] font-semibold px-4 py-2 rounded-xl transition-colors shadow-md bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-400 hover:from-blue-500 hover:to-teal-300 text-white ml-1"
            >
              Bắt đầu ngay
            </Link>
          </div>

          {/* Mobile hamburger & Theme toggle */}
          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle className="!w-8 !h-8 !rounded-[6px]" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="p-1.5 rounded-lg transition-colors"
              style={{ color: "var(--landing-ink)" }}
              aria-label={mobileMenuOpen ? "Đóng menu" : "Mở menu điều hướng"}
              aria-expanded={mobileMenuOpen}
            >
              <span className="material-symbols-outlined text-[24px]">
                {mobileMenuOpen ? "close" : "menu"}
              </span>
            </button>
          </div>
        </nav>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div
            className="md:hidden border-b px-6 py-5 space-y-3 shadow-2xl"
            style={{
              background: "var(--landing-bg2)",
              borderColor: "var(--landing-line)",
            }}
          >
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium py-1.5 transition-colors"
              style={{ color: "var(--landing-ink)" }}
            >
              Trang chủ
            </Link>
            <Link
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium py-1.5 transition-colors"
              style={{ color: "var(--landing-ink)" }}
            >
              Tính năng
            </Link>
            <Link
              href="#solutions"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium py-1.5 transition-colors"
              style={{ color: "var(--landing-ink)" }}
            >
              Giải pháp
            </Link>
            <Link
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium py-1.5 transition-colors"
              style={{ color: "var(--landing-ink)" }}
            >
              Quy trình
            </Link>
            <Link
              href="#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium py-1.5 transition-colors"
              style={{ color: "var(--landing-ink)" }}
            >
              Câu hỏi thường gặp
            </Link>
            <div
              className="pt-3 border-t flex flex-col gap-2.5"
              style={{ borderColor: "var(--landing-line)" }}
            >
              <Link
                href="/auth/sign-in"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 text-sm font-semibold rounded-lg border transition-colors"
                style={{
                  color: "var(--landing-ink)",
                  borderColor: "var(--landing-line)",
                  background: "var(--landing-surface)",
                }}
              >
                Đăng nhập
              </Link>
              <Link
                href="/auth/sign-up"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 text-sm font-semibold rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md"
              >
                Bắt đầu ngay
              </Link>
            </div>
          </div>
        )}
      </header>

      <main id="main-content">
        {/* ==================== HERO ==================== */}
        <section className="relative z-10 mx-auto max-w-[1400px] px-4 sm:px-6 md:px-10 pt-24 sm:pt-32">
          <div className="text-center mb-12 sm:mb-14">
            {/* Tag */}
            <div
              className="inline-flex items-center gap-2 mb-6 sm:mb-8 max-w-full"
              style={{
                fontFamily: "var(--font-jbm), monospace",
                fontSize: 11,
                color: "var(--landing-mid)",
                letterSpacing: "0.06em",
                border: "1px solid var(--landing-line)",
                borderRadius: 6,
                padding: "6px 12px",
                animation: "fadeIn 0.7s ease both",
              }}
            >
              <span
                className="w-[6px] h-[6px] rounded-full shrink-0"
                style={{
                  background: "var(--landing-pop)",
                  animation: "landingPulse 2s infinite",
                }}
              />
              <span className="truncate">
                NỀN TẢNG GIẢNG DẠY &amp; HỌC TẬP THÔNG MINH
              </span>
            </div>

            {/* H1 */}
            <h1
              className="text-[28px] sm:text-[44px] md:text-[56px] lg:text-[68px] font-extrabold tracking-tight leading-[1.15] sm:leading-[1.08] break-words"
              style={{
                animation: "fadeIn 0.7s ease 0.1s both",
              }}
            >
              AI Class Room —
              <br />
              Lớp học thông minh với{" "}
              {/* Static full-wrapping text on screens < 640px so nothing gets clipped */}
              <span
                className="sm:hidden"
                style={{ color: "var(--landing-pop)" }}
              >
                video bài giảng, câu hỏi Bloom &amp; chấm điểm tự động.
              </span>
              {/* Rotating words on screens >= 640px */}
              <span
                ref={rotateRef}
                className="hero-rotate hidden sm:inline-block"
                style={{ color: "var(--landing-pop)" }}
              >
                {ROTATING_WORDS.map((w, i) => (
                  <span
                    key={w}
                    ref={(el) => {
                      wordRefs.current[i] = el;
                    }}
                    className={`word ${i === wordIndex ? "active" : ""} ${i === prevWordIndex ? "out" : ""}`}
                  >
                    {w}
                  </span>
                ))}
              </span>
            </h1>

            {/* Sub */}
            <p
              className="mt-5 sm:mt-6 mx-auto text-sm sm:text-base leading-relaxed max-w-[580px] px-1"
              style={{
                color: "var(--landing-mid)",
                animation: "fadeIn 0.7s ease 0.2s both",
              }}
            >
              Hỗ trợ giảng viên và sinh viên chuyển đổi giáo trình thành video
              bài giảng có phụ đề, xây dựng ngân hàng câu hỏi theo thang nhận
              thức Bloom, chấm điểm tự động và xuất chuẩn Moodle trên một nền
              tảng thống nhất.
            </p>

            {/* CTAs — Direct Link elements without nested <button> */}
            <div
              className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 max-w-md sm:max-w-none mx-auto"
              style={{ animation: "fadeIn 0.7s ease 0.3s both" }}
            >
              <Link
                href="/auth/sign-up"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold relative overflow-hidden transition-transform hover:-translate-y-0.5"
                style={{
                  background: "var(--landing-pop)",
                  color: "#ffffff",
                  boxShadow:
                    "0 0 28px var(--landing-pop-glow), 0 2px 8px rgba(0,0,0,0.25)",
                }}
              >
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: 18 }}
                >
                  arrow_forward
                </span>
                <span>Trải nghiệm ngay</span>
              </Link>
              <Link
                href="#features"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-sm font-medium transition-colors"
                style={{
                  border: "1px solid var(--landing-line)",
                  color: "var(--landing-ink)",
                  background: "var(--landing-card)",
                }}
              >
                <span>Khám phá tính năng</span>
              </Link>
            </div>
          </div>

          {/* ==================== PRODUCT DEMO ==================== */}
          <div
            className="mx-auto max-w-[1100px]"
            style={{
              animation: "fadeIn 1s ease 0.4s both",
            }}
          >
            <div
              className="relative z-[1] rounded-[14px] overflow-hidden transition-transform duration-500"
              style={{
                background: "var(--landing-bg2)",
                border: "1px solid var(--landing-line)",
                boxShadow: isDark
                  ? "0 40px 100px -20px rgba(0,0,0,0.65), 0 0 60px var(--landing-pop-glow)"
                  : "0 30px 80px -20px rgba(15,23,42,0.18), 0 0 40px var(--landing-pop-glow)",
              }}
            >
              {/* Window bar */}
              <div
                className="flex items-center h-[36px] px-3.5 gap-1.5"
                style={{
                  borderBottom: "1px solid var(--landing-line)",
                  background: "var(--landing-surface)",
                }}
              >
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ background: "#ff5f57" }}
                />
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ background: "#febc2e" }}
                />
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ background: "#28c840" }}
                />
                <div
                  className="flex-1 text-center truncate px-2"
                  style={{
                    fontFamily: "var(--font-jbm), monospace",
                    fontSize: 11,
                    color: "var(--landing-dim)",
                  }}
                >
                  AI Class Room — Lớp học: Hệ Quản trị Cơ sở dữ liệu
                </div>
              </div>

              {/* Demo body */}
              <div className="grid grid-cols-1 md:grid-cols-[220px_1fr_220px] min-h-[380px]">
                {/* Sources col */}
                <div
                  className="p-4 text-[12px] border-b md:border-b-0 md:border-r"
                  style={{ borderColor: "var(--landing-line)" }}
                >
                  <div
                    className="flex items-center gap-1.5 mb-3.5 font-semibold"
                    style={{
                      fontFamily: "var(--font-jbm), monospace",
                      fontSize: 10,
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                      color: "var(--landing-dim)",
                    }}
                  >
                    <span>Tài liệu học tập</span>
                    <span
                      className="flex-1 h-px"
                      style={{ background: "var(--landing-line)" }}
                    />
                  </div>
                  {[
                    {
                      icon: "description",
                      name: "Chương 3 — Cơ sở dữ liệu.pdf",
                      hl: true,
                      delay: "0.4s",
                    },
                    {
                      icon: "slideshow",
                      name: "Slide_Chuan_Hoa_3NF.pptx",
                      hl: false,
                      delay: "0.6s",
                    },
                    {
                      icon: "article",
                      name: "Bai_Tap_Thuc_Hanh_SQL.docx",
                      hl: false,
                      delay: "0.8s",
                    },
                    {
                      icon: "menu_book",
                      name: "De_Cuong_Hoc_Phan_CSDL.pdf",
                      hl: false,
                      delay: "1.0s",
                    },
                  ].map((s) => (
                    <div
                      key={s.name}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] mb-1 text-[11px] transition-colors"
                      style={{
                        color: s.hl
                          ? "var(--landing-ink)"
                          : "var(--landing-mid)",
                        background: s.hl
                          ? "var(--landing-tag-bg)"
                          : "transparent",
                        opacity: 0,
                        transform: "translateX(-8px)",
                        animation: `srcIn 0.3s ease ${s.delay} forwards`,
                      }}
                    >
                      <span
                        className="material-symbols-outlined shrink-0"
                        style={{ fontSize: 15, color: "var(--landing-pop)" }}
                      >
                        {s.icon}
                      </span>
                      <span className="truncate">{s.name}</span>
                    </div>
                  ))}
                  <div
                    className="mt-3 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-[11px]"
                    style={{
                      border: "1px dashed rgba(34,211,238,0.35)",
                      color: "var(--landing-teal)",
                      opacity: 0,
                      animation: "srcIn 0.3s ease 1.1s forwards",
                    }}
                  >
                    <span
                      className="material-symbols-outlined shrink-0"
                      style={{ fontSize: 14 }}
                    >
                      verified
                    </span>
                    <span className="truncate">
                      Đã đồng bộ chỉ mục ngữ nghĩa
                    </span>
                  </div>
                </div>

                {/* Chat col */}
                <div className="p-4 md:px-6" style={{ fontSize: 12 }}>
                  <div
                    className="flex items-center gap-1.5 mb-3.5 font-semibold"
                    style={{
                      fontFamily: "var(--font-jbm), monospace",
                      fontSize: 10,
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                      color: "var(--landing-dim)",
                    }}
                  >
                    <span>Hỏi–đáp theo ngữ cảnh</span>
                    <span
                      className="flex-1 h-px"
                      style={{ background: "var(--landing-line)" }}
                    />
                  </div>
                  <div
                    className="px-3.5 py-2.5 rounded-xl mb-3 max-w-[92%] text-[12px] font-medium"
                    style={{
                      background: "var(--landing-tag-bg)",
                      border: "1px solid var(--landing-line)",
                      color: "var(--landing-ink)",
                      lineHeight: 1.5,
                    }}
                  >
                    Hãy giải thích chuẩn hoá dữ liệu cấp 3 (3NF) và cho ví dụ.
                  </div>
                  <div
                    ref={aiMsgRef}
                    className="d-msg-ai px-3.5 py-3 rounded-xl max-w-[96%] min-h-[84px] text-[12px]"
                    style={{
                      background: "var(--landing-surface)",
                      border: "1px solid var(--landing-line)",
                      color: "var(--landing-mid)",
                      lineHeight: 1.7,
                    }}
                  />
                  <div
                    ref={pipelineRef}
                    className="mt-3.5 px-3 py-2.5 rounded-lg"
                    style={{
                      background: "var(--landing-tag-bg)",
                      border: "1px solid var(--landing-line)",
                      fontFamily: "var(--font-jbm), monospace",
                      fontSize: 10,
                      lineHeight: 1.9,
                    }}
                  />
                </div>

                {/* Studio col */}
                <div
                  className="p-4 text-[12px] border-t md:border-t-0 md:border-l"
                  style={{ borderColor: "var(--landing-line)" }}
                >
                  <div
                    className="flex items-center gap-1.5 mb-3.5 font-semibold"
                    style={{
                      fontFamily: "var(--font-jbm), monospace",
                      fontSize: 10,
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                      color: "var(--landing-dim)",
                    }}
                  >
                    <span>Công cụ Studio</span>
                    <span
                      className="flex-1 h-px"
                      style={{ background: "var(--landing-line)" }}
                    />
                  </div>
                  {[
                    {
                      icon: "smart_display",
                      label: "Video bài giảng",
                      hl: true,
                      filled: true,
                    },
                    {
                      icon: "school",
                      label: "Ngân hàng câu hỏi Bloom",
                      hl: true,
                      filled: false,
                    },
                    {
                      icon: "quiz",
                      label: "Đề kiểm tra",
                      hl: false,
                      filled: false,
                    },
                    {
                      icon: "menu_book",
                      label: "Hướng dẫn ôn tập",
                      hl: false,
                      filled: false,
                    },
                    {
                      icon: "account_tree",
                      label: "Sơ đồ tư duy",
                      hl: false,
                      filled: false,
                    },
                    {
                      icon: "style",
                      label: "Thẻ ghi nhớ",
                      hl: false,
                      filled: false,
                    },
                  ].map((t) => (
                    <div
                      key={t.label}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-[6px] mb-1.5 text-[11px] transition-colors"
                      style={{
                        border: "1px solid var(--landing-line)",
                        background: t.hl
                          ? "var(--landing-tag-bg)"
                          : "transparent",
                        color: t.hl
                          ? "var(--landing-ink)"
                          : "var(--landing-mid)",
                      }}
                    >
                      <span
                        className={`material-symbols-outlined shrink-0 ${t.filled ? "icon-filled" : ""}`}
                        style={{
                          fontSize: 15,
                          color: t.hl
                            ? "var(--landing-pop)"
                            : "var(--landing-dim)",
                        }}
                      >
                        {t.icon}
                      </span>
                      <span className="truncate">{t.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Hero fade */}
        <div
          aria-hidden="true"
          className="h-[80px] -mt-[80px] relative z-[11] pointer-events-none"
          style={{
            background:
              "linear-gradient(to bottom, transparent, var(--landing-bg))",
          }}
        />

        {/* ==================== DOUBLE MARQUEE ==================== */}
        <div
          className="relative z-10 overflow-hidden py-2.5"
          style={{
            borderTop: "1px solid var(--landing-line)",
            borderBottom: "1px solid var(--landing-line)",
          }}
        >
          <div className="marquee-row" style={{ color: "var(--landing-dim)" }}>
            <div className="inner">
              {MARQUEE_ROW_1.map((item) => (
                <span key={`r1-a-${item}`}>
                  <span className="px-[18px]">{item}</span>
                  <span className="sep" style={{ color: "var(--landing-pop)" }}>
                    /
                  </span>
                </span>
              ))}
              {MARQUEE_ROW_1.map((item) => (
                <span key={`r1-b-${item}`} aria-hidden="true">
                  <span className="px-[18px]">{item}</span>
                  <span className="sep" style={{ color: "var(--landing-pop)" }}>
                    /
                  </span>
                </span>
              ))}
            </div>
          </div>
          <div className="marquee-row" style={{ color: "var(--landing-dim)" }}>
            <div className="inner">
              {MARQUEE_ROW_2.map((item) => (
                <span key={`r2-a-${item}`}>
                  <span className="px-[18px]">{item}</span>
                  <span className="sep" style={{ color: "var(--landing-pop)" }}>
                    /
                  </span>
                </span>
              ))}
              {MARQUEE_ROW_2.map((item) => (
                <span key={`r2-b-${item}`} aria-hidden="true">
                  <span className="px-[18px]">{item}</span>
                  <span className="sep" style={{ color: "var(--landing-pop)" }}>
                    /
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* ==================== CORE CAPABILITIES (REPLACES UNVERIFIED STATS) ==================== */}
        <section
          aria-label="Năng lực cốt lõi"
          className="relative z-10 mx-auto mt-14 sm:mt-20 max-w-[1100px] px-4 sm:px-6 md:px-10 landing-reveal"
        >
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 overflow-hidden rounded-xl"
            style={{
              gap: 1,
              background: "var(--landing-line)",
              border: "1px solid var(--landing-line)",
            }}
          >
            {PRODUCT_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="p-6 flex flex-col justify-between transition-colors"
                style={{
                  background: "var(--landing-bg)",
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className="w-9 h-9 rounded-lg flex items-center justify-center"
                      style={{
                        background: "var(--landing-tag-bg)",
                        color: "var(--landing-pop)",
                      }}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {pillar.icon}
                      </span>
                    </span>
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold"
                      style={{
                        background: "var(--landing-surface)",
                        color: "var(--landing-pop)",
                        border: "1px solid var(--landing-line)",
                      }}
                    >
                      {pillar.badge}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold mb-1.5">{pillar.title}</h2>
                  <p
                    className="text-xs leading-relaxed"
                    style={{ color: "var(--landing-mid)" }}
                  >
                    {pillar.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== FEATURE 1: CONTEXTUAL Q&A ==================== */}
        <section
          id="features"
          className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6 md:px-10 py-16 sm:py-24 md:py-28"
        >
          <div className="grid md:grid-cols-2 gap-10 md:gap-16 items-center landing-reveal">
            <div>
              <div
                className="mb-2.5 font-semibold"
                style={{
                  fontFamily: "var(--font-jbm), monospace",
                  fontSize: 11,
                  textTransform: "uppercase",
                  letterSpacing: "0.14em",
                  color: "var(--landing-pop)",
                }}
              >
                HỎI – ĐÁP THEO NGỮ CẢNH
              </div>
              <h2 className="mb-4 text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight leading-tight">
                Không chỉ tìm từ khoá.
                <br />
                Hiểu sâu nội dung bài giảng.
              </h2>
              <p
                className="text-sm leading-relaxed max-w-[440px]"
                style={{ color: "var(--landing-mid)" }}
              >
                Giáo trình và slide được phân đoạn theo cấu trúc mục lục, kết
                hợp tìm kiếm ngữ nghĩa để trích xuất đúng nội dung bài học. Mỗi
                câu trả lời đều gắn kèm trích dẫn nguồn và mốc thời gian trong
                video bài giảng.
              </p>
            </div>
            <div
              className="rounded-xl p-4 sm:p-6 relative overflow-hidden transition-colors"
              style={{
                border: "1px solid var(--landing-line)",
                background: "var(--landing-card)",
              }}
            >
              <div className="rag-col relative pl-0 sm:pl-6">
                <div
                  className="hidden sm:block absolute left-[11px] top-4 bottom-4 w-px"
                  style={{
                    background:
                      "linear-gradient(to bottom, var(--landing-pop), var(--landing-teal), var(--landing-amber), #34d399)",
                    opacity: 0.25,
                  }}
                />
                {RAG_ROWS.map((row) => (
                  <div
                    key={row.tag}
                    className="rag-row flex flex-wrap sm:flex-nowrap items-center gap-2.5 px-3 py-2.5 rounded-lg mb-2 transition-colors"
                    data-delay={row.delay}
                    style={{
                      border: "1px solid var(--landing-line)",
                      fontFamily: "var(--font-jbm), monospace",
                      fontSize: 11,
                      color: "var(--landing-mid)",
                      background: "var(--landing-surface)",
                    }}
                  >
                    <span
                      className="material-symbols-outlined shrink-0"
                      style={{ fontSize: 16, color: row.color }}
                    >
                      {row.icon}
                    </span>
                    <span
                      className="inline-block px-2 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wide shrink-0"
                      style={{
                        background:
                          row.tagClass === "t-pop"
                            ? "var(--landing-tag-bg)"
                            : row.tagClass === "t-teal"
                              ? "rgba(45,212,191,0.12)"
                              : row.tagClass === "t-amber"
                                ? "rgba(251,191,36,0.12)"
                                : "rgba(52,211,153,0.12)",
                        color: row.color,
                      }}
                    >
                      {row.tag}
                    </span>
                    <span className="break-words">{row.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ==================== FEATURE 2: TEACHING WORKFLOW ==================== */}
        <section
          id="solutions"
          className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6 md:px-10 pb-16 sm:pb-24 md:pb-28"
        >
          <div className="grid md:grid-cols-2 gap-10 md:gap-16 items-center landing-reveal">
            <div className="md:order-2">
              <div
                className="mb-2.5 font-semibold"
                style={{
                  fontFamily: "var(--font-jbm), monospace",
                  fontSize: 11,
                  textTransform: "uppercase",
                  letterSpacing: "0.14em",
                  color: "var(--landing-teal)",
                }}
              >
                SOẠN GIẢNG &amp; ĐÁNH GIÁ
              </div>
              <h2 className="mb-4 text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight leading-tight">
                Tự động hoá quy trình
                <br />
                chuẩn bị học liệu &amp; đề thi.
              </h2>
              <p
                className="text-sm leading-relaxed max-w-[440px]"
                style={{ color: "var(--landing-mid)" }}
              >
                Từ giáo trình môn học, hệ thống hỗ trợ trích xuất kịch bản
                thuyết giảng, khởi tạo ngân hàng câu hỏi theo 6 mức độ nhận thức
                Bloom, chấm điểm bài làm tự động và xuất tệp chuẩn Moodle XML.
              </p>
            </div>
            <div
              className="md:order-1 rounded-xl p-4 sm:p-6 relative overflow-hidden transition-colors"
              style={{
                border: "1px solid var(--landing-line)",
                background: "var(--landing-card)",
              }}
            >
              <div
                className="gantt-container space-y-2"
                style={{
                  fontFamily: "var(--font-jbm), monospace",
                  fontSize: 10,
                }}
              >
                {GANTT_ROWS.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center gap-2.5 py-1"
                  >
                    <div
                      className="w-[82px] sm:w-[92px] shrink-0 text-right font-semibold truncate"
                      style={{ color: row.color }}
                    >
                      {row.label}
                    </div>
                    <div
                      className="gantt-bar-wrap flex-1 h-4 rounded overflow-hidden"
                      style={
                        {
                          background: "var(--landing-surface)",
                          "--w": row.w,
                        } as React.CSSProperties
                      }
                    >
                      <div
                        className="gantt-bar"
                        style={{ background: row.color }}
                      />
                    </div>
                    <div
                      className="text-[10px] w-16 sm:w-20 shrink-0 text-right truncate"
                      style={{ color: "var(--landing-mid)" }}
                    >
                      {row.note}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ==================== FEATURE 3: VIDEO & AUDIO STUDIO ==================== */}
        <section className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6 md:px-10 pb-16 sm:pb-24 md:pb-28">
          <div className="grid md:grid-cols-2 gap-10 md:gap-16 items-center landing-reveal">
            <div>
              <div
                className="mb-2.5 font-semibold"
                style={{
                  fontFamily: "var(--font-jbm), monospace",
                  fontSize: 11,
                  textTransform: "uppercase",
                  letterSpacing: "0.14em",
                  color: "var(--landing-purple)",
                }}
              >
                VIDEO STUDIO &amp; AUDIO
              </div>
              <h2 className="mb-4 text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight leading-tight">
                Bài giảng sinh động
                <br />
                từ giáo trình của bạn.
              </h2>
              <p
                className="text-sm leading-relaxed max-w-[440px]"
                style={{ color: "var(--landing-mid)" }}
              >
                Tạo video bài giảng với hình đại diện giảng viên AI, slide minh
                hoạ theo từng phần và phụ đề WebVTT/SRT. Hỗ trợ thêm chế độ tóm
                tắt âm thanh hai giọng đọc để sinh viên ôn tập thuận tiện.
              </p>
            </div>
            <div
              className="rounded-xl p-4 sm:p-6 relative overflow-hidden transition-colors"
              style={{
                border: "1px solid var(--landing-line)",
                background: "var(--landing-card)",
              }}
            >
              {/* Speakers */}
              <div className="flex items-start gap-2.5 py-2">
                <div
                  className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                  style={{ background: "var(--landing-pop)" }}
                />
                <div>
                  <div
                    style={{
                      fontFamily: "var(--font-jbm), monospace",
                      fontSize: 10,
                      fontWeight: 600,
                      color: "var(--landing-ink)",
                    }}
                  >
                    GIẢNG VIÊN AI
                  </div>
                  <div
                    className="text-xs italic mt-0.5 leading-relaxed"
                    style={{ color: "var(--landing-mid)" }}
                  >
                    &ldquo;Trong Chương 3, trọng tâm là phân biệt phụ thuộc hàm
                    đầy đủ và phụ thuộc bắc cầu khi thiết kế lược đồ cơ sở dữ
                    liệu...&rdquo;
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2.5 py-2">
                <div
                  className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                  style={{ background: "var(--landing-purple)" }}
                />
                <div>
                  <div
                    style={{
                      fontFamily: "var(--font-jbm), monospace",
                      fontSize: 10,
                      fontWeight: 600,
                      color: "var(--landing-ink)",
                    }}
                  >
                    TRỢ GIẢNG AI
                  </div>
                  <div
                    className="text-xs italic mt-0.5 leading-relaxed"
                    style={{ color: "var(--landing-mid)" }}
                  >
                    &ldquo;Chúng ta hãy xem ví dụ tách bảng SinhVien_Khoa ngay
                    trên slide tiếp theo để đạt dạng chuẩn 3NF.&rdquo;
                  </div>
                </div>
              </div>

              {/* Waveform player */}
              <div
                className="flex items-center gap-3 mt-3.5 p-3 rounded-lg"
                style={{
                  background: "var(--landing-tag-bg)",
                  border: "1px solid var(--landing-line)",
                }}
              >
                <button
                  type="button"
                  onClick={toggleWave}
                  aria-label={
                    waveIsPlaying
                      ? "Tạm dừng mô phỏng âm thanh bài giảng"
                      : "Phát mô phỏng âm thanh bài giảng"
                  }
                  className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                  style={{
                    background: "var(--landing-pop)",
                    boxShadow: "0 0 16px var(--landing-pop-glow)",
                  }}
                >
                  <span
                    className="material-symbols-outlined icon-filled"
                    style={{ fontSize: 18, color: "white" }}
                  >
                    {waveIsPlaying ? "pause" : "play_arrow"}
                  </span>
                </button>
                <div className="flex-1 min-w-0">
                  <div
                    ref={waveBarsRef}
                    aria-hidden="true"
                    className="flex items-end gap-[1.5px] h-6 overflow-hidden"
                  />
                  <div
                    className="h-[3px] rounded-sm mt-1.5 relative"
                    style={{ background: "var(--landing-surface)" }}
                  >
                    <div
                      ref={waveFillRef}
                      className="h-full rounded-sm"
                      style={{ background: "var(--landing-pop)", width: "0%" }}
                    />
                    <div
                      ref={waveThumbRef}
                      className="absolute -top-[3px] w-[9px] h-[9px] rounded-full"
                      style={{
                        background: "var(--landing-pop)",
                        left: "0%",
                        transform: "translateX(-50%)",
                        boxShadow: "0 0 6px var(--landing-pop-glow)",
                      }}
                    />
                  </div>
                  <div
                    className="flex justify-between mt-1"
                    style={{
                      fontFamily: "var(--font-jbm), monospace",
                      fontSize: 10,
                      color: "var(--landing-dim)",
                    }}
                  >
                    <span ref={waveTimeRef}>0:00</span>
                    <span>8:47</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== FEATURE 4: TOOLS ==================== */}
        <section className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6 md:px-10 pb-16 sm:pb-24 md:pb-28">
          <div className="grid md:grid-cols-2 gap-10 md:gap-16 items-center landing-reveal">
            <div className="md:order-2">
              <div
                className="mb-2.5 font-semibold"
                style={{
                  fontFamily: "var(--font-jbm), monospace",
                  fontSize: 11,
                  textTransform: "uppercase",
                  letterSpacing: "0.14em",
                  color: "var(--landing-amber)",
                }}
              >
                CÔNG CỤ HỌC TẬP
              </div>
              <h2 className="mb-4 text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight leading-tight">
                Công cụ học tập
                <br />
                bám sát tài liệu nguồn.
              </h2>
              <p
                className="text-sm leading-relaxed max-w-[440px]"
                style={{ color: "var(--landing-mid)" }}
              >
                Mọi học liệu sinh ra đều dựa trực tiếp trên tài liệu bạn đã tải
                lên: Video bài giảng, Ngân hàng câu hỏi theo thang Bloom, Đề
                kiểm tra chấm điểm tự động, Sơ đồ tư duy và Thẻ ghi nhớ.
              </p>
            </div>
            <div
              className="md:order-1 rounded-xl p-4 sm:p-6 relative overflow-hidden transition-colors"
              style={{
                border: "1px solid var(--landing-line)",
                background: "var(--landing-card)",
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {TOOLS.map((tool) => (
                  <div
                    key={tool.label}
                    className={`flex flex-col justify-between gap-1 px-3 py-2.5 rounded-lg text-xs transition-colors ${tool.span ? "sm:col-span-2" : ""}`}
                    style={{
                      border: "1px solid var(--landing-line)",
                      background: "var(--landing-surface)",
                      color: "var(--landing-ink)",
                    }}
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <span
                        className="material-symbols-outlined shrink-0"
                        style={{ fontSize: 16, color: tool.color }}
                      >
                        {tool.icon}
                      </span>
                      <span>{tool.label}</span>
                    </div>
                    <div
                      className="text-[11px] pl-6"
                      style={{
                        color: "var(--landing-mid)",
                      }}
                    >
                      {tool.preview}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ==================== STEPS (#about) ==================== */}
        <section
          id="about"
          className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6 md:px-10 pb-16 sm:pb-24 md:pb-28"
        >
          <div className="mb-10 sm:mb-14 landing-reveal">
            <div
              className="mb-2.5 font-semibold"
              style={{
                fontFamily: "var(--font-jbm), monospace",
                fontSize: 11,
                textTransform: "uppercase",
                letterSpacing: "0.14em",
                color: "var(--landing-pop)",
              }}
            >
              QUY TRÌNH TRIỂN KHAI
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight leading-tight">
              Ba bước xây dựng lớp học thông minh.
            </h2>
          </div>
          <div
            className="grid grid-cols-1 md:grid-cols-3 overflow-hidden rounded-xl"
            style={{
              gap: 1,
              background: "var(--landing-line)",
              border: "1px solid var(--landing-line)",
            }}
          >
            {[
              {
                n: "01",
                icon: "upload_file",
                title: "Tải lên học liệu môn học",
                body: "Đưa giáo trình PDF, tài liệu Word, slide bài giảng hoặc ghi chú vào không gian lớp học để hệ thống phân tích và lập chỉ mục.",
              },
              {
                n: "02",
                icon: "auto_awesome",
                title: "Khởi tạo bài giảng & câu hỏi",
                body: "Tự động sinh kịch bản video bài giảng có phụ đề, xây dựng ngân hàng câu hỏi theo 6 mức độ Bloom và tạo đề kiểm tra không trùng lặp.",
              },
              {
                n: "03",
                icon: "school",
                title: "Hỏi–đáp, chấm điểm & xuất LMS",
                body: "Sinh viên hỏi–đáp theo ngữ cảnh kèm mốc thời gian video, làm bài kiểm tra chấm tự động và giảng viên xuất chuẩn Moodle XML.",
              },
            ].map((step) => (
              <div
                key={step.n}
                className="step-card relative p-7 sm:p-9 transition-colors"
                style={{
                  background: "var(--landing-bg)",
                }}
              >
                <div
                  aria-hidden="true"
                  className="absolute top-4 right-5 select-none pointer-events-none"
                  style={{
                    fontSize: 64,
                    fontWeight: 800,
                    letterSpacing: "-0.06em",
                    lineHeight: 1,
                    color: isDark
                      ? "rgba(255,255,255,0.04)"
                      : "rgba(15,23,42,0.05)",
                  }}
                >
                  {step.n}
                </div>
                <div
                  className="step-icon w-10 h-10 rounded-lg flex items-center justify-center mb-4"
                  style={{
                    background: "var(--landing-tag-bg)",
                    border: "1px solid var(--landing-line)",
                  }}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: 20, color: "var(--landing-pop)" }}
                  >
                    {step.icon}
                  </span>
                </div>
                <h3 className="mb-2 text-base font-bold tracking-tight">
                  {step.title}
                </h3>
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: "var(--landing-mid)" }}
                >
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== FAQ (#faq) ==================== */}
        <section
          id="faq"
          className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6 md:px-10 pb-16 sm:pb-24 md:pb-28"
        >
          <div className="mb-10 sm:mb-12 landing-reveal">
            <div
              className="mb-2.5 font-semibold"
              style={{
                fontFamily: "var(--font-jbm), monospace",
                fontSize: 11,
                textTransform: "uppercase",
                letterSpacing: "0.14em",
                color: "var(--landing-pop)",
              }}
            >
              CÂU HỎI THƯỜNG GẶP
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight leading-tight">
              Giải đáp về AI Class Room.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 landing-reveal">
            {FAQ_ITEMS.map((item) => (
              <div
                key={item.q}
                className="rounded-xl p-5 sm:p-6 transition-colors"
                style={{
                  border: "1px solid var(--landing-line)",
                  background: "var(--landing-card)",
                }}
              >
                <h3 className="text-sm sm:text-base font-bold mb-2 flex items-start gap-2.5">
                  <span
                    className="material-symbols-outlined text-[18px] mt-0.5 shrink-0"
                    style={{ color: "var(--landing-pop)" }}
                  >
                    help
                  </span>
                  <span>{item.q}</span>
                </h3>
                <p
                  className="text-xs sm:text-sm leading-relaxed pl-7"
                  style={{ color: "var(--landing-mid)" }}
                >
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== FINAL CTA ==================== */}
        <section className="relative z-10 text-center overflow-hidden landing-reveal px-4 sm:px-6 md:px-10 py-16 sm:py-24">
          <h2 className="relative text-2xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-tight mb-4">
            Bắt đầu lớp học thông minh{" "}
            <span style={{ color: "var(--landing-pop)" }}>
              đầu tiên của bạn.
            </span>
          </h2>
          <p
            className="text-sm sm:text-base mb-8 relative max-w-lg mx-auto"
            style={{ color: "var(--landing-mid)" }}
          >
            Khởi tạo không gian học liệu, tạo bài giảng AI và ngân hàng câu hỏi
            Bloom ngay hôm nay.
          </p>
          <Link
            href="/auth/sign-up"
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg text-sm sm:text-[15px] font-semibold relative overflow-hidden transition-transform hover:-translate-y-0.5"
            style={{
              background: "var(--landing-pop)",
              color: "#ffffff",
              boxShadow:
                "0 0 28px var(--landing-pop-glow), 0 2px 8px rgba(0,0,0,0.25)",
            }}
          >
            <span
              className="material-symbols-outlined"
              style={{ fontSize: 18 }}
            >
              arrow_forward
            </span>
            <span>Tạo tài khoản ngay</span>
          </Link>
        </section>
      </main>

      {/* ==================== BACK TO TOP ==================== */}
      <button
        type="button"
        aria-label="Cuộn lên đầu trang"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className={`fixed bottom-7 right-7 z-[90] w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-opacity border-none ${showBackTop ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        style={{
          background: "var(--landing-pop)",
          color: "white",
          boxShadow: "0 0 16px var(--landing-pop-glow)",
        }}
      >
        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
          arrow_upward
        </span>
      </button>

      <Footer />

      {/* Scoped helper styles */}
      <style>{`
        .d-cite {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 15px;
          height: 15px;
          border-radius: 50%;
          font-size: 8px;
          font-weight: 700;
          background: var(--landing-pop-d);
          color: white;
          vertical-align: middle;
          margin: 0 1px;
        }
        .d-msg-ai strong {
          color: var(--landing-ink);
          font-weight: 600;
        }
      `}</style>
    </div>
  );
}
