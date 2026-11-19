"use client";

import type {
  LectureSegment,
  LectureSubtitleCue,
  TeacherAvatar,
} from "@notebooklm/core/video-lecture";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "../../contexts/locale";

interface Props {
  content: Record<string, unknown> | null;
  assetUrl?: string | null;
}

export function VideoLecturePlayer({ content, assetUrl }: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Dữ liệu bài giảng
  const topic =
    (content?.topic as string) ||
    (en ? "Course lecture" : "Bài giảng học phần");
  const teacher = (content?.teacher as TeacherAvatar) || {
    name: "Thầy Đại Hoàng",
    title: en ? "AI Instructor" : "Giảng viên Trí tuệ nhân tạo",
    avatarUrl:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80",
    bio: en
      ? "Artificial intelligence specialist with a visual, practical teaching style."
      : "Chuyên gia trí tuệ nhân tạo, phong thái trực quan và thực tế.",
  };
  const segments = useMemo(
    () => (content?.segments as LectureSegment[]) || [],
    [content?.segments],
  );
  const subtitles = useMemo(
    () => (content?.subtitles as LectureSubtitleCue[]) || [],
    [content?.subtitles],
  );
  const vttContent = (content?.vttContent as string) || "";
  const srtContent = (content?.srtContent as string) || "";
  const mediaUrl = assetUrl || (content?.videoUrl as string | null) || null;
  const totalDuration =
    (content?.totalDurationSeconds as number) ||
    segments.reduce((acc, s) => acc + s.durationSeconds, 0) ||
    60;

  // Trạng thái phát
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [activeTab, setActiveTab] = useState<
    "timeline" | "subtitles" | "teacher"
  >("timeline");
  const [mouthOpen, setMouthOpen] = useState(false);
  const [lipSyncEnabled, setLipSyncEnabled] = useState(true);
  const [mouthYPercent, setMouthYPercent] = useState(69);
  const [mouthShape, setMouthShape] = useState<number>(0);
  const [showLipSyncAdjust, setShowLipSyncAdjust] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mediaMessage, setMediaMessage] = useState<string | null>(null);

  // Tìm phân đoạn hiện tại dựa trên currentTime
  const currentSegment = useMemo(() => {
    return (
      segments.find(
        (s) => currentTime >= s.startSeconds && currentTime < s.endSeconds,
      ) ||
      segments[segments.length - 1] || {
        order: 1,
        title: topic,
        slideBullets: [
          en
            ? "Preparing lecture content..."
            : "Đang chuẩn bị nội dung bài giảng...",
        ],
        speechText: "",
        durationSeconds: 10,
        startSeconds: 0,
        endSeconds: 10,
        visualType: "avatar-focus",
      }
    );
  }, [segments, currentTime, topic, en]);

  // Tìm phụ đề hiện tại
  const currentSubtitle = useMemo(() => {
    return (
      subtitles.find((c) => currentTime >= c.start && currentTime <= c.end)
        ?.text || ""
    );
  }, [subtitles, currentTime]);

  // Bộ đếm thời gian phát (Timer loop)
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPlaying && !mediaUrl) {
      interval = setInterval(() => {
        setCurrentTime((prev) => {
          const next = prev + 0.1 * playbackRate;
          if (next >= totalDuration) {
            setIsPlaying(false);
            return totalDuration;
          }
          return next;
        });
      }, 100);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, playbackRate, totalDuration, mediaUrl]);

  // Xác định thời điểm giảng viên đang nói (đang phát VÀ có phụ đề câu nói)
  const isSpeaking =
    isPlaying && Boolean(currentSubtitle && currentSubtitle.trim().length > 0);

  // Hiệu ứng Lip-sync khẩu hình giáo viên chuyển động nhịp nhàng theo câu nói
  useEffect(() => {
    let mouthInterval: NodeJS.Timeout | null = null;
    if (isSpeaking && lipSyncEnabled) {
      // Chu kỳ khẩu hình âm tiết: nguyên âm A/E (2, 4), O/U (3), phụ âm khép nhẹ (1, 0)
      const shapes = [1, 2, 0, 2, 3, 1, 4, 2, 0, 3];
      let idx = 0;
      mouthInterval = setInterval(() => {
        const shape = shapes[idx % shapes.length];
        setMouthShape(shape);
        setMouthOpen(shape > 0);
        idx++;
      }, 140 / playbackRate);
    } else {
      setMouthShape(0);
      setMouthOpen(false);
    }
    return () => {
      if (mouthInterval) clearInterval(mouthInterval);
    };
  }, [isSpeaking, lipSyncEnabled, playbackRate]);

  // Lắng nghe sự kiện click vào timestamp từ khung Chat Hỏi-đáp
  useEffect(() => {
    function handleSeekEvent(e: Event) {
      const custom = e as CustomEvent<{ seconds?: number; timestamp?: string }>;
      if (typeof custom.detail?.seconds === "number") {
        setCurrentTime(
          Math.min(totalDuration, Math.max(0, custom.detail.seconds)),
        );
        setIsPlaying(true);
      }
    }
    window.addEventListener("classroom:seek-video", handleSeekEvent);
    return () =>
      window.removeEventListener("classroom:seek-video", handleSeekEvent);
  }, [totalDuration]);

  // Giọng đọc trình duyệt (Web Speech Synthesis fallback nếu không có assetUrl)
  useEffect(() => {
    if (
      mediaUrl ||
      typeof window === "undefined" ||
      !("speechSynthesis" in window)
    )
      return;

    if (!isPlaying) {
      window.speechSynthesis.cancel();
      return;
    }

    // Khi chuyển phân đoạn thì phát câu thoại của phân đoạn đó
    const speakSegment = () => {
      window.speechSynthesis.cancel();
      if (!currentSegment.speechText) return;

      const utterance = new SpeechSynthesisUtterance(currentSegment.speechText);
      utterance.rate = playbackRate;
      utterance.lang = "vi-VN";

      const voices = window.speechSynthesis.getVoices();
      const viVoice = voices.find((v) => v.lang.includes("vi"));
      if (viVoice) utterance.voice = viVoice;

      window.speechSynthesis.speak(utterance);
    };

    speakSegment();

    return () => {
      window.speechSynthesis.cancel();
    };
  }, [currentSegment.speechText, isPlaying, playbackRate, mediaUrl]);

  useEffect(() => {
    const syncFullscreen = () => {
      setIsFullscreen(document.fullscreenElement === stageRef.current);
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  useEffect(() => {
    if (mediaUrl && videoRef.current)
      videoRef.current.playbackRate = playbackRate;
  }, [mediaUrl, playbackRate]);

  const togglePlay = () => {
    if (mediaUrl) {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) {
        void video.play().catch(() => {
          setMediaMessage(
            en ? "The video could not start." : "Không thể bắt đầu phát video.",
          );
        });
      } else {
        video.pause();
      }
      return;
    }
    if (currentTime >= totalDuration) {
      setCurrentTime(0);
    }
    setIsPlaying(!isPlaying);
  };

  const seekTo = (seconds: number) => {
    const next = Math.min(totalDuration, Math.max(0, seconds));
    if (mediaUrl && videoRef.current) videoRef.current.currentTime = next;
    setCurrentTime(next);
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const downloadFile = (contentStr: string, fileName: string, mime: string) => {
    const blob = new Blob([contentStr], { type: mime });
    downloadBlob(blob, fileName);
  };

  const downloadBlob = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const toggleFullscreen = async () => {
    const stage = stageRef.current;
    if (!stage) return;
    try {
      if (document.fullscreenElement === stage) {
        await document.exitFullscreen();
      } else {
        await stage.requestFullscreen();
      }
    } catch {
      setMediaMessage(
        en
          ? "Fullscreen is unavailable in this browser."
          : "Trình duyệt này không hỗ trợ chế độ toàn màn hình.",
      );
    }
  };

  const downloadVideo = async () => {
    if (!mediaUrl) {
      setMediaMessage(
        en
          ? "This is an interactive preview. The MP4/WebM download appears after the render job finishes."
          : "Đây là bản xem trước tương tác. Nút tải MP4/WebM sẽ xuất hiện khi tác vụ render hoàn tất.",
      );
      return;
    }

    const safeName =
      topic
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .toLowerCase() || "video-lecture";

    const url = new URL(mediaUrl, window.location.origin);
    url.searchParams.set("download", "1");
    const link = document.createElement("a");
    link.href = url.toString();
    link.download = `${safeName}.mp4`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto" ref={containerRef}>
      {/* ── VIDEO PLAYER STAGE (16:9) ─────────────────────────────────── */}
      <div
        ref={stageRef}
        className={`relative aspect-video w-full rounded-3xl overflow-hidden bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col justify-between select-none ${
          isFullscreen ? "rounded-none border-0" : ""
        }`}
      >
        {mediaUrl && (
          <>
            <video
              ref={videoRef}
              src={mediaUrl}
              controls
              playsInline
              preload="metadata"
              className="absolute inset-0 z-40 h-full w-full bg-black object-contain"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onTimeUpdate={(event) =>
                setCurrentTime(event.currentTarget.currentTime)
              }
              onLoadedMetadata={(event) => {
                if (Number.isFinite(event.currentTarget.duration)) {
                  setCurrentTime(event.currentTarget.currentTime);
                }
              }}
              onError={() =>
                setMediaMessage(
                  en
                    ? "The rendered video could not be loaded."
                    : "Không thể tải tệp video đã render.",
                )
              }
            >
              <track
                kind="captions"
                srcLang="vi"
                label={en ? "Vietnamese" : "Tiếng Việt"}
                src={`data:text/vtt;charset=utf-8,${encodeURIComponent(vttContent)}`}
              />
            </video>

            {/* ── DYNAMIC LIP-SYNC & AUDIO WAVE OVERLAY ON MP4 VIDEO ── */}
            {lipSyncEnabled && (
              <div className="absolute inset-0 z-40 pointer-events-none overflow-hidden select-none">
                {/* Target Avatar Card Area in 1280x720 video (x: 930, y: 215, w: 220, h: 220) */}
                <div
                  className="absolute"
                  style={{
                    left: "72.656%",
                    top: "29.861%",
                    width: "17.188%",
                    height: "30.556%",
                  }}
                >
                  {/* Subtle pulsing speaking glow border around avatar */}
                  {isSpeaking && (
                    <div className="absolute -inset-1.5 rounded-2xl bg-gradient-to-r from-rose-500/50 via-purple-500/40 to-pink-500/50 opacity-80 blur-[3px] animate-pulse" />
                  )}

                  {/* Speaking indicator tag */}
                  {isSpeaking && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[9px] font-bold shadow-md tracking-wider uppercase animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                      {en ? "Speaking" : "Đang giảng"}
                    </div>
                  )}

                  {/* Animated Mouth Cavity Overlay */}
                  <div
                    className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex items-center justify-center transition-all duration-100 ease-out"
                    style={{
                      top: `${mouthYPercent}%`,
                    }}
                  >
                    <div
                      className="relative rounded-full transition-all duration-100 ease-out overflow-hidden flex items-center justify-center shadow-md"
                      style={{
                        width:
                          mouthShape === 0
                            ? "20px"
                            : mouthShape === 1
                              ? "26px"
                              : mouthShape === 2
                                ? "30px"
                                : mouthShape === 3
                                  ? "24px"
                                  : "33px",
                        height:
                          mouthShape === 0
                            ? "2px"
                            : mouthShape === 1
                              ? "8px"
                              : mouthShape === 2
                                ? "13px"
                                : mouthShape === 3
                                  ? "15px"
                                  : "16px",
                        backgroundColor: "#2e0e0e",
                        border: "1.5px solid rgba(168, 50, 50, 0.75)",
                        boxShadow: "inset 0 2px 4px rgba(0, 0, 0, 0.85)",
                        opacity: mouthShape === 0 ? 0 : 0.95,
                        transform: mouthShape === 0 ? "scale(0.8)" : "scale(1)",
                      }}
                    >
                      {/* Upper teeth row */}
                      {mouthShape > 0 && (
                        <div
                          className="absolute top-0 inset-x-1 rounded-b-sm bg-white/95 shadow-sm transition-all"
                          style={{
                            height: mouthShape >= 2 ? "3px" : "1.5px",
                          }}
                        />
                      )}
                      {/* Tongue hint */}
                      {mouthShape >= 2 && (
                        <div className="absolute bottom-0 w-3/5 h-2 rounded-t-full bg-rose-500/85 transition-all" />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="absolute right-3 top-3 z-50 flex items-center gap-1 rounded-lg border border-white/15 bg-black/65 p-1 text-white shadow-lg backdrop-blur">
              {/* Toggle Lip-Sync button */}
              <button
                type="button"
                onClick={() => setLipSyncEnabled((prev) => !prev)}
                title={
                  lipSyncEnabled
                    ? en
                      ? "Disable Lip-Sync"
                      : "Tắt khẩu hình AI"
                    : en
                      ? "Enable Lip-Sync"
                      : "Bật khẩu hình AI"
                }
                aria-label={lipSyncEnabled ? "Disable Lip-Sync" : "Enable Lip-Sync"}
                className={`flex items-center gap-1 rounded px-2 py-1 text-xs font-bold transition-colors ${
                  lipSyncEnabled
                    ? "bg-rose-600/90 text-white shadow-sm"
                    : "text-white/60 hover:bg-white/15 hover:text-white"
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">
                  record_voice_over
                </span>
                <span className="hidden sm:inline text-[10px]">
                  {lipSyncEnabled ? "Khẩu hình ON" : "Khẩu hình OFF"}
                </span>
              </button>

              {/* Adjust mouth Y slider popover toggle */}
              {lipSyncEnabled && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowLipSyncAdjust((prev) => !prev)}
                    title={en ? "Adjust mouth position" : "Chỉnh vị trí khuôn miệng"}
                    aria-label="Adjust mouth position"
                    className={`rounded p-1.5 transition-colors ${
                      showLipSyncAdjust
                        ? "bg-white/25 text-white"
                        : "text-white/70 hover:bg-white/15 hover:text-white"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      tune
                    </span>
                  </button>
                  {showLipSyncAdjust && (
                    <div className="absolute right-0 top-10 z-50 p-3 rounded-2xl bg-black/90 border border-white/20 shadow-2xl backdrop-blur-md text-white w-56 space-y-2 select-none">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>{en ? "Mouth position Y" : "Vị trí khẩu hình Y"}</span>
                        <span className="font-mono text-[11px] text-rose-400 font-bold">{mouthYPercent}%</span>
                      </div>
                      <input
                        type="range"
                        min="55"
                        max="85"
                        value={mouthYPercent}
                        onChange={(e) => setMouthYPercent(Number(e.target.value))}
                        className="w-full accent-rose-500 cursor-pointer"
                      />
                      <p className="text-[10px] text-zinc-400 leading-tight">
                        {en
                          ? "Drag to align precisely with the avatar mouth."
                          : "Kéo thanh trượt để khớp chính xác vị trí miệng của ảnh chân dung."}
                      </p>
                    </div>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => void downloadVideo()}
                title={en ? "Download video" : "Tải video"}
                aria-label={en ? "Download video" : "Tải video"}
                className="rounded p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <span className="material-symbols-outlined text-[18px]">
                  download
                </span>
              </button>
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                title={
                  isFullscreen
                    ? en
                      ? "Exit fullscreen"
                      : "Thoát toàn màn hình"
                    : en
                      ? "Fullscreen"
                      : "Toàn màn hình"
                }
                aria-label={
                  isFullscreen
                    ? en
                      ? "Exit fullscreen"
                      : "Thoát toàn màn hình"
                    : en
                      ? "Fullscreen"
                      : "Toàn màn hình"
                }
                className="rounded p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {isFullscreen ? "fullscreen_exit" : "fullscreen"}
                </span>
              </button>
            </div>
          </>
        )}
        {/* Security Watermark (Bảo mật & Bản quyền AI Class Room) */}
        <div className="absolute top-4 right-4 z-20 pointer-events-none select-none flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/10 text-[10px] font-mono uppercase tracking-wider text-white/50">
          <span className="material-symbols-outlined text-[13px] text-rose-400">
            verified_user
          </span>
          <span>AI CLASS ROOM · PROTECTED · {teacher.name}</span>
        </div>
        <div className="absolute bottom-16 left-6 z-20 pointer-events-none select-none text-[10px] font-mono tracking-widest uppercase text-white/15 rotate-[-8deg]">
          AI CLASS ROOM · WATERMARK · NOT FOR DISTRIBUTION
        </div>
        {/* Background Slide Canvas */}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-zinc-900 to-indigo-950/60 p-8 sm:p-12 flex flex-col justify-between">
          {/* Header Slide */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              {/* biome-ignore lint/performance/noImgElement: shared UI package */}
              <img
                src="/brand/logos/symbol.svg"
                alt="AI Class Room"
                className="w-5 h-5 object-contain pointer-events-none"
              />
              <span className="text-[11px] font-mono tracking-widest uppercase text-cyan-300/80 font-bold">
                AI CLASS ROOM · VIDEO STUDIO
              </span>
            </div>
            <div className="text-xs font-mono text-white/60 bg-white/5 px-2.5 py-1 rounded-md border border-white/10">
              Slide {currentSegment.order} / {segments.length}
            </div>
          </div>

          {/* Body Slide: Title & Bullets */}
          <div className="my-auto pr-36 sm:pr-48 space-y-4">
            <h2 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight drop-shadow-md">
              {currentSegment.title}
            </h2>
            <ul className="space-y-2.5">
              {currentSegment.slideBullets.map((bullet: string) => (
                <li
                  key={bullet}
                  className="flex items-start gap-2.5 text-xs sm:text-base text-zinc-300 font-medium"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-400 mt-2 shrink-0" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            {currentSegment.keywords && currentSegment.keywords.length > 0 && (
              <div className="flex items-center gap-1.5 pt-2">
                {currentSegment.keywords.map((kw: string) => (
                  <span
                    key={kw}
                    className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-300 border border-rose-500/20"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Subtitles Overlay Bar */}
          <div className="relative z-20 min-h-[44px] flex items-center justify-center text-center px-4 py-2 bg-black/60 backdrop-blur-md rounded-2xl border border-white/10">
            <p className="text-xs sm:text-sm font-semibold text-white drop-shadow">
              {currentSubtitle ||
                `${currentSegment.speechText.slice(0, 80)}...`}
            </p>
          </div>
        </div>

        {/* ── TEACHER AVATAR WITH LIP-SYNC ANIMATION ────────────────────── */}
        <div className="absolute right-6 bottom-16 sm:right-10 sm:bottom-20 z-10 flex flex-col items-center">
          <div className="relative group">
            {/* Glowing audio wave ring */}
            {isPlaying && (
              <div className="absolute -inset-2 rounded-full bg-gradient-to-r from-rose-500 to-purple-600 opacity-60 blur-md animate-pulse" />
            )}

            {/* Avatar Frame */}
            <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden border-2 border-white/30 shadow-2xl bg-zinc-800">
              {/* biome-ignore lint/performance/noImgElement: shared UI package */}
              <img
                src={teacher.avatarUrl}
                alt={teacher.name}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />

              {/* Dynamic Lip-Sync Mouth Overlay */}
              {isPlaying && (
                <div
                  className={`absolute left-1/2 -translate-x-1/2 bottom-[26%] bg-rose-950/80 border border-rose-500/40 rounded-full transition-all duration-100 shadow-inner ${
                    mouthOpen
                      ? "w-4 h-3.5 opacity-90 scale-110"
                      : "w-3 h-1 opacity-50 scale-90"
                  }`}
                />
              )}

              {/* Speaking Indicator Badge */}
              <div className="absolute bottom-1 inset-x-0 flex justify-center">
                <span
                  className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-white ${
                    isPlaying ? "bg-rose-600 animate-pulse" : "bg-black/60"
                  }`}
                >
                  {isPlaying
                    ? en
                      ? "Speaking"
                      : "Đang giảng"
                    : en
                      ? "Ready"
                      : "Sẵn sàng"}
                </span>
              </div>
            </div>
          </div>
          <p className="text-[11px] font-bold text-white mt-1.5 drop-shadow truncate max-w-[120px]">
            {teacher.name}
          </p>
        </div>

        {/* ── PLAYER CONTROLS OVERLAY (BOTTOM) ─────────────────────────── */}
        <div className="relative z-30 p-3 sm:p-4 bg-gradient-to-t from-black via-black/80 to-transparent flex flex-col gap-2">
          {/* Progress Timeline Slider */}
          <div
            role="slider"
            tabIndex={0}
            aria-label={en ? "Video timeline" : "Thanh tiến trình video"}
            aria-valuemin={0}
            aria-valuemax={totalDuration}
            aria-valuenow={Math.round(currentTime)}
            className="group relative w-full h-1.5 hover:h-2.5 bg-white/20 rounded-full cursor-pointer transition-all overflow-hidden"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pos = (e.clientX - rect.left) / rect.width;
              seekTo(pos * totalDuration);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") seekTo(currentTime + 5);
              if (e.key === "ArrowLeft") seekTo(currentTime - 5);
            }}
          >
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-pink-500 rounded-full transition-all"
              style={{ width: `${(currentTime / totalDuration) * 100}%` }}
            />
          </div>

          {/* Buttons row */}
          <div className="flex items-center justify-between text-white text-xs">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={
                  isPlaying ? (en ? "Pause" : "Tạm dừng") : en ? "Play" : "Phát"
                }
                className="w-8 h-8 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center shadow-lg transition-transform active:scale-95 text-white"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {isPlaying ? "pause" : "play_arrow"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => seekTo(currentTime - 5)}
                title={en ? "Rewind 5s" : "Tua lùi 5s"}
                aria-label={en ? "Rewind 5s" : "Tua lùi 5s"}
                className="text-white/70 hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  replay_5
                </span>
              </button>

              <button
                type="button"
                onClick={() => seekTo(currentTime + 5)}
                title={en ? "Forward 5s" : "Tua tới 5s"}
                aria-label={en ? "Forward 5s" : "Tua tới 5s"}
                className="text-white/70 hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  forward_5
                </span>
              </button>

              <div className="font-mono text-[11px] text-white/80">
                {formatSeconds(currentTime)} / {formatSeconds(totalDuration)}
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Playback speed */}
              <div className="flex items-center bg-white/10 rounded-lg p-0.5">
                {[1, 1.25, 1.5].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors ${
                      playbackRate === rate
                        ? "bg-rose-600 text-white font-bold"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    {rate}x
                  </button>
                ))}
              </div>

              {/* Download dropdown */}
              <button
                type="button"
                onClick={() =>
                  downloadFile(vttContent, `${topic}-subtitles.vtt`, "text/vtt")
                }
                title={en ? "Download WebVTT subtitles" : "Tải phụ đề WebVTT"}
                aria-label={
                  en ? "Download WebVTT subtitles" : "Tải phụ đề WebVTT"
                }
                className="text-white/70 hover:text-white transition-colors flex items-center gap-1 text-[11px]"
              >
                <span className="material-symbols-outlined text-[16px]">
                  subtitles
                </span>
                <span className="hidden sm:inline">VTT</span>
              </button>

              <button
                type="button"
                onClick={() => void downloadVideo()}
                title={
                  mediaUrl
                    ? en
                      ? "Download video"
                      : "Tải video"
                    : en
                      ? "Video export is not ready yet"
                      : "Bản video chưa được render"
                }
                aria-label={
                  mediaUrl
                    ? en
                      ? "Download video"
                      : "Tải video"
                    : en
                      ? "Video export is not ready yet"
                      : "Bản video chưa được render"
                }
                className={`transition-colors flex items-center gap-1 text-[11px] ${
                  mediaUrl
                    ? "text-white/70 hover:text-white"
                    : "text-white/35 hover:text-white/60"
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">
                  download
                </span>
                <span className="hidden sm:inline">Video</span>
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                title={
                  isFullscreen
                    ? en
                      ? "Exit fullscreen"
                      : "Thoát toàn màn hình"
                    : en
                      ? "Fullscreen"
                      : "Toàn màn hình"
                }
                aria-label={
                  isFullscreen
                    ? en
                      ? "Exit fullscreen"
                      : "Thoát toàn màn hình"
                    : en
                      ? "Fullscreen"
                      : "Toàn màn hình"
                }
                className="text-white/70 hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {isFullscreen ? "fullscreen_exit" : "fullscreen"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {mediaMessage && (
        <output className="block rounded-xl border border-border-subtle bg-elevated px-3 py-2 text-xs text-fg-secondary">
          {mediaMessage}
        </output>
      )}

      {/* ── TABS & DETAILED BREAKDOWN ─────────────────────────────────── */}
      <div className="border border-border-subtle rounded-3xl bg-canvas overflow-hidden shadow-sm">
        {/* Navigation Tabs */}
        <div className="flex border-b border-border-subtle bg-elevated/40 px-4 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("timeline")}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-all shrink-0 ${
              activeTab === "timeline"
                ? "border-rose-500 text-rose-600 dark:text-rose-400 bg-canvas"
                : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">
              schedule
            </span>
            {en
              ? `Timeline & Script (${segments.length} slides)`
              : `Mốc thời gian & Kịch bản (${segments.length} slide)`}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("subtitles")}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-all shrink-0 ${
              activeTab === "subtitles"
                ? "border-rose-500 text-rose-600 dark:text-rose-400 bg-canvas"
                : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">
              closed_caption
            </span>
            {en
              ? "Synced Subtitles (WebVTT / SRT)"
              : "Phụ đề đồng bộ (WebVTT / SRT)"}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("teacher")}
            className={`py-3 px-4 text-xs font-bold border-b-2 flex items-center gap-2 transition-all shrink-0 ${
              activeTab === "teacher"
                ? "border-rose-500 text-rose-600 dark:text-rose-400 bg-canvas"
                : "border-transparent text-fg-muted hover:text-fg"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">
              account_box
            </span>
            {en ? "Instructor" : "Giảng viên"}
          </button>
        </div>

        {/* Tab 1: Mốc thời gian tương tác (Interactive Timestamps) */}
        {activeTab === "timeline" && (
          <div className="p-6 space-y-3">
            <p className="text-xs text-fg-muted mb-2">
              {en
                ? "💡 Click any timestamp below to jump directly to that part of the lecture:"
                : "💡 Bấm vào bất kỳ mốc thời gian nào để video tự động nhảy đến đúng thời điểm giáo viên giảng phần đó:"}
            </p>
            <div className="space-y-2">
              {segments.map((seg) => {
                const isActive =
                  currentTime >= seg.startSeconds &&
                  currentTime < seg.endSeconds;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => seekTo(seg.startSeconds)}
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start gap-4 ${
                      isActive
                        ? "border-rose-500 bg-rose-50/40 dark:bg-rose-950/20 shadow-sm"
                        : "border-border-subtle hover:border-border-strong hover:bg-elevated/30"
                    }`}
                  >
                    <span
                      className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 flex items-center gap-1 ${
                        isActive
                          ? "bg-rose-500 text-white"
                          : "bg-accent-soft text-fg-accent hover:bg-rose-100 dark:hover:bg-rose-900/40"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        play_circle
                      </span>
                      [{formatSeconds(seg.startSeconds)}]
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-fg truncate">
                          Slide {seg.order}: {seg.title}
                        </h4>
                        <span className="text-[10px] text-fg-muted font-mono">
                          ({seg.durationSeconds} {en ? "s" : "giây"})
                        </span>
                      </div>
                      <p className="text-xs text-fg-muted mt-1 leading-relaxed">
                        {seg.speechText}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Phụ đề WebVTT & SRT */}
        {activeTab === "subtitles" && (
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-fg">
                  {en ? "Standardized subtitle files" : "Tệp phụ đề chuẩn hóa"}
                </h4>
                <p className="text-[11px] text-fg-muted">
                  {en
                    ? "Fully compatible with Moodle LMS, YouTube, and VLC media players"
                    : "Hỗ trợ đầy đủ các trình phát LMS Moodle, YouTube và VLC"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(vttContent, `${topic}.vtt`, "text/vtt")
                  }
                  className="px-3 py-1.5 rounded-xl border border-border-subtle hover:border-border-strong text-xs font-semibold text-fg flex items-center gap-1.5 transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px] text-rose-500">
                    download
                  </span>
                  {en ? "Download WebVTT (.vtt)" : "Tải WebVTT (.vtt)"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(srtContent, `${topic}.srt`, "text/plain")
                  }
                  className="px-3 py-1.5 rounded-xl border border-border-subtle hover:border-border-strong text-xs font-semibold text-fg flex items-center gap-1.5 transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px] text-rose-500">
                    download
                  </span>
                  {en ? "Download SubRip (.srt)" : "Tải SubRip (.srt)"}
                </button>
              </div>
            </div>

            <pre className="p-4 rounded-2xl bg-zinc-950 text-zinc-300 font-mono text-[11px] max-h-72 overflow-y-auto leading-relaxed border border-zinc-800">
              {vttContent}
            </pre>
          </div>
        )}

        {/* Tab 3: Giảng viên Avatar */}
        {activeTab === "teacher" && (
          <div className="p-6 flex flex-col sm:flex-row items-center sm:items-start gap-6">
            {/* biome-ignore lint/performance/noImgElement: shared UI package */}
            <img
              src={teacher.avatarUrl}
              alt={teacher.name}
              className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl object-cover border border-border-subtle shadow-md"
            />
            <div className="space-y-2 text-center sm:text-left flex-1">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <h3 className="text-base font-bold text-fg">{teacher.name}</h3>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold">
                  {content?.mode === "avatar_lipsync"
                    ? (en ? "AI Synthesized Voice & Lip-sync" : "Giọng nói & Khẩu hình AI")
                    : (en ? "AI Narration & Teacher Portrait" : "Giọng đọc AI & Ảnh đại diện")}
                </span>
              </div>
              <p className="text-xs font-semibold text-fg-secondary">
                {teacher.title}
              </p>
              <p className="text-xs text-fg-muted leading-relaxed">
                {teacher.bio}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
