"use client";

import {
  TEACHER_AVATAR_PRESETS,
  type TeacherAvatar,
} from "@notebooklm/core/video-lecture";
import { useState } from "react";
import { useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";

interface Props {
  open: boolean;
  onClose: () => void;
  notebookId: string;
  onLectureCreated?: (output: unknown) => void;
}

export function VideoLectureModal({
  open,
  onClose,
  notebookId,
  onLectureCreated,
}: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const utils = trpc.useUtils();
  const [topic, setTopic] = useState("");
  const [length, setLength] = useState<"short" | "medium" | "long">("medium");
  const [selectedAvatarId, setSelectedAvatarId] = useState("avatar-male-hoang");
  const [customAvatarUrl, setCustomAvatarUrl] = useState<string | null>(null);
  const [slideTheme, setSlideTheme] = useState<
    "modern" | "academic" | "chalkboard"
  >("modern");
  const [voiceSampleName, setVoiceSampleName] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [progressStage, setProgressStage] = useState("");
  const [progressMessage, setProgressMessage] = useState("");
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleCustomImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCustomAvatarUrl(reader.result as string);
      setSelectedAvatarId("avatar-custom");
    };
    reader.readAsDataURL(file);
  };

  const handleVoiceSampleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setVoiceSampleName(file.name);
    }
  };

  const handleGenerate = async () => {
    setBusy(true);
    setErrorMsg(null);
    setProgressStage("init");
    setProgressMessage(
      en ? "Initializing studio..." : "Đang khởi tạo studio...",
    );
    setProgressPct(5);

    try {
      const response = await fetch("/api/studio/video-lecture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notebookId,
          topic: topic.trim() || undefined,
          length,
          avatarId: selectedAvatarId,
          customAvatarUrl:
            selectedAvatarId === "avatar-custom" ? customAvatarUrl : undefined,
          slideTheme,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(
          data.error ||
            (en
              ? "Failed to create video lecture."
              : "Không thể tạo video bài giảng."),
        );
      }

      const reader = response.body?.getReader();
      if (!reader)
        throw new Error(
          en
            ? "Unable to connect to server SSE stream."
            : "Không thể kết nối luồng SSE từ máy chủ.",
        );

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const rawEvent of events) {
          if (!rawEvent.trim()) continue;
          const matchEvent = rawEvent.match(/^event:\s*(\w+)/m);
          const matchData = rawEvent.match(/^data:\s*(.*)$/m);

          const eventName = matchEvent ? matchEvent[1] : "message";
          const data = matchData ? JSON.parse(matchData[1]) : {};

          if (eventName === "progress") {
            setProgressStage(data.stage);
            setProgressMessage(data.message);
            setProgressPct(data.progressPct ?? 50);
          } else if (eventName === "done") {
            setProgressPct(100);
            setProgressMessage(
              en ? "Video lecture completed!" : "Hoàn thành video bài giảng!",
            );
            utils.studio.list.invalidate({ notebookId });
            setTimeout(() => {
              setBusy(false);
              onClose();
              if (onLectureCreated) {
                onLectureCreated(data.payload);
              }
            }, 800);
            return;
          } else if (eventName === "queued") {
            setProgressPct(100);
            setProgressMessage(
              en
                ? "The video is rendering in the background. You can close this window."
                : "Video đang được render nền. Bạn có thể đóng cửa sổ này.",
            );
            utils.studio.list.invalidate({ notebookId });
            setTimeout(() => {
              setBusy(false);
              onClose();
            }, 1_100);
            return;
          } else if (eventName === "error") {
            throw new Error(
              data.message ||
                (en
                  ? "Lecture generation encountered an issue."
                  : "Quá trình tạo bài giảng gặp sự cố."),
            );
          }
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-canvas border border-border-subtle rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-border-subtle flex items-center justify-between bg-gradient-to-r from-rose-500/10 via-purple-500/5 to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center text-white shadow-md shadow-rose-500/20">
              <span className="material-symbols-outlined text-[20px]">
                videocam
              </span>
            </div>
            <div>
              <h2 className="text-base font-bold text-fg flex items-center gap-2">
                Video Lecture Studio
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                  AI Avatar &amp; Lip-Sync
                </span>
              </h2>
              <p className="text-xs text-fg-muted">
                {en
                  ? "Automatically generate pedagogical scripts, lecturer voice, avatar video, and WebVTT captions"
                  : "Tự động sinh kịch bản sư phạm, giọng giảng viên, video avatar và phụ đề WebVTT"}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={en ? "Close" : "Đóng"}
            disabled={busy}
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-fg-muted hover:text-fg hover:bg-border-subtle/50 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 flex items-start gap-3 text-xs text-red-600 dark:text-red-400">
              <span className="material-symbols-outlined text-base shrink-0 mt-0.5">
                error
              </span>
              <div className="flex-1">{errorMsg}</div>
            </div>
          )}

          {busy ? (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-5">
              <div className="relative">
                <div className="w-20 h-20 rounded-full border-4 border-rose-500/20 border-t-rose-500 animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center font-bold text-sm text-rose-500">
                  {progressPct}%
                </div>
              </div>
              <div className="space-y-1.5 max-w-sm">
                <h4 className="text-sm font-bold text-fg capitalize">
                  {progressStage || (en ? "Processing" : "Đang xử lý")}
                </h4>
                <p className="text-xs text-fg-muted">
                  {progressMessage ||
                    (en
                      ? "Orchestrating AI models..."
                      : "Hệ thống đang điều phối mô hình...")}
                </p>
              </div>
              <div className="w-full max-w-md h-2 bg-border-subtle rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-purple-600 transition-all duration-300 rounded-full"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          ) : (
            <>
              {/* 1. Chủ đề bài giảng */}
              <div className="space-y-2">
                <label
                  htmlFor="video-lecture-topic"
                  className="text-xs font-bold uppercase tracking-wider text-fg-secondary flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[15px] text-rose-500">
                    menu_book
                  </span>
                  {en
                    ? "1. Lecture topic / prompt"
                    : "1. Chủ đề bài giảng (Topic / Prompt)"}
                </label>
                <input
                  id="video-lecture-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={
                    en
                      ? "Leave blank to use the course title and all sources..."
                      : "Để trống sẽ dùng tiêu đề và toàn bộ tài liệu nguồn trong lớp học..."
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-border-subtle bg-canvas text-fg text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/30 transition-all"
                />
              </div>

              {/* 2. Chọn Ảnh Giáo Viên (Avatar Presets & Custom Upload) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-fg-secondary flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-rose-500">
                      person
                    </span>
                    {en
                      ? "2. Lecturer avatar & lip-sync"
                      : "2. Ảnh giảng viên (Teacher Avatar & Lip-sync)"}
                  </span>
                  <label className="text-[11px] text-rose-500 font-semibold cursor-pointer hover:underline flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">
                      cloud_upload
                    </span>
                    {en ? "Upload lecturer photo" : "Tải ảnh giáo viên lên"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCustomImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {TEACHER_AVATAR_PRESETS.map((avatar: TeacherAvatar) => {
                    const isSelected = selectedAvatarId === avatar.id;
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        onClick={() => setSelectedAvatarId(avatar.id)}
                        className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                          isSelected
                            ? "border-rose-500 bg-rose-50/50 dark:bg-rose-950/20 shadow-sm"
                            : "border-border-subtle hover:border-border-strong bg-canvas"
                        }`}
                      >
                        {/* biome-ignore lint/performance/noImgElement: shared UI package supports web & desktop */}
                        <img
                          src={avatar.avatarUrl}
                          alt={avatar.name}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 shadow-sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-fg truncate">
                            {avatar.name}
                          </p>
                          <p className="text-[10px] text-fg-muted line-clamp-2 leading-tight mt-0.5">
                            {avatar.title}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  {customAvatarUrl && (
                    <button
                      type="button"
                      onClick={() => setSelectedAvatarId("avatar-custom")}
                      className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                        selectedAvatarId === "avatar-custom"
                          ? "border-rose-500 bg-rose-50/50 dark:bg-rose-950/20 shadow-sm"
                          : "border-border-subtle hover:border-border-strong bg-canvas"
                      }`}
                    >
                      {/* biome-ignore lint/performance/noImgElement: data URL from user file upload */}
                      <img
                        src={customAvatarUrl}
                        alt="Custom Avatar"
                        className="w-12 h-12 rounded-xl object-cover shrink-0 shadow-sm border border-rose-300"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-fg truncate">
                          {en ? "Custom photo" : "Ảnh tùy chỉnh"}
                        </p>
                        <p className="text-[10px] text-rose-500 font-semibold mt-0.5">
                          {en
                            ? "User uploaded photo"
                            : "Ảnh người dùng tải lên"}
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              </div>

              {/* 3. Giọng giảng viên & Mẫu giọng (Voice Cloning) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-fg-secondary flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-rose-500">
                      timer
                    </span>
                    {en ? "3. Lecture duration" : "3. Thời lượng bài giảng"}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      {
                        id: "short",
                        label: en ? "Short" : "Ngắn",
                        desc: en ? "3 slides (~1-2m)" : "3 slide (~1-2p)",
                      },
                      {
                        id: "medium",
                        label: en ? "Medium" : "Vừa",
                        desc: en ? "5 slides (~3-5m)" : "5 slide (~3-5p)",
                      },
                      {
                        id: "long",
                        label: en ? "Deep" : "Sâu",
                        desc: en ? "8 slides (~6-8m)" : "8 slide (~6-8p)",
                      },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setLength(item.id as "short" | "medium" | "long")
                        }
                        className={`p-2.5 rounded-xl border text-center transition-all ${
                          length === item.id
                            ? "border-rose-500 bg-rose-50/50 dark:bg-rose-950/20 font-bold text-rose-600 dark:text-rose-400"
                            : "border-border-subtle text-fg-secondary hover:border-border-strong"
                        }`}
                      >
                        <div className="text-xs">{item.label}</div>
                        <div className="text-[9px] text-fg-muted font-normal mt-0.5">
                          {item.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-fg-secondary flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[15px] text-rose-500">
                      palette
                    </span>
                    {en ? "4. Slide theme" : "4. Phong cách Slide bài học"}
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "modern", label: en ? "Modern" : "Hiện đại" },
                      { id: "academic", label: en ? "Academic" : "Học thuật" },
                      {
                        id: "chalkboard",
                        label: en ? "Chalkboard" : "Bảng đen",
                      },
                    ].map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() =>
                          setSlideTheme(
                            theme.id as "modern" | "academic" | "chalkboard",
                          )
                        }
                        className={`p-2.5 rounded-xl border text-center transition-all text-xs ${
                          slideTheme === theme.id
                            ? "border-rose-500 bg-rose-50/50 dark:bg-rose-950/20 font-bold text-rose-600 dark:text-rose-400"
                            : "border-border-subtle text-fg-secondary hover:border-border-strong"
                        }`}
                      >
                        {theme.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 5. Tải file âm thanh mẫu (Voice Cloning Sample) */}
              <div className="p-3.5 rounded-2xl bg-accent-soft/40 border border-border-subtle flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-500 flex items-center justify-center">
                    <span className="material-symbols-outlined text-base">
                      mic
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-fg">
                      {en
                        ? "Voice sample (Optional)"
                        : "Giọng mẫu bài giảng (Tùy chọn)"}
                    </p>
                    <p className="text-[11px] text-fg-muted">
                      {voiceSampleName
                        ? en
                          ? `Selected: ${voiceSampleName}`
                          : `Đã chọn: ${voiceSampleName}`
                        : en
                          ? "Upload an mp3/wav sample to emulate the lecturer's vocal timbre"
                          : "Hỗ trợ tải lên file mp3/wav để mô phỏng âm sắc giáo viên"}
                    </p>
                  </div>
                </div>
                <label className="px-3 py-1.5 rounded-xl border border-border-subtle bg-canvas text-xs font-semibold text-fg hover:border-border-strong cursor-pointer transition-colors shrink-0">
                  {voiceSampleName
                    ? en
                      ? "Change file"
                      : "Đổi file"
                    : en
                      ? "Choose sample"
                      : "Chọn file mẫu"}
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleVoiceSampleUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {!busy && (
          <div className="px-6 py-4 border-t border-border-subtle bg-canvas flex items-center justify-between">
            <span className="text-[11px] text-fg-muted flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px] text-emerald-500">
                verified
              </span>
              {en
                ? "Auto-exports WebVTT captions & pedagogical script"
                : "Tự động xuất phụ đề WebVTT & Kịch bản sư phạm"}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-fg-muted hover:text-fg hover:bg-border-subtle/40 transition-colors"
              >
                {en ? "Cancel" : "Hủy"}
              </button>
              <button
                type="button"
                onClick={handleGenerate}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-xs font-bold hover:brightness-105 active:scale-95 transition-all shadow-md shadow-rose-500/20 flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">
                  auto_awesome
                </span>
                {en ? "Create Video Lecture" : "Tạo Video bài giảng"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
