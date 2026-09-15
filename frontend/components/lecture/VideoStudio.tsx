"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createVideoJob, getVideoJobStatus, checkVideoSystem, saveVideoProgress, getVideoProgress } from "@/app/actions/video";
import { apiUrl } from "@/lib/api";
import { ensureBrowserAccessToken } from "@/lib/auth/browser-token";

interface Props {
  lectureId: string;
  initialVideoUrl?: string;
  /** Teachers/admins can create lip-sync videos; students only watch. */
  canManage?: boolean;
}

export default function VideoStudio({ lectureId, initialVideoUrl, canManage = false }: Props) {
const [videoUrl, setVideoUrl] = useState<string | null>(initialVideoUrl || null);
  const [scriptText, setScriptText] = useState("");
  const [teacherImageUrl, setTeacherImageUrl] = useState("");
  const [language, setLanguage] = useState("vi");
  const [voice, setVoice] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [systemStatus, setSystemStatus] = useState<{ ffmpeg_available: boolean; huggingface_space: string } | null>(null);
  const [lastSavedPosition, setLastSavedPosition] = useState(0);
  const [generatingScript, setGeneratingScript] = useState(false);
  
  // Video player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  
  // Interactive Video State (Phase 2)
  const [questions, setQuestions] = useState<any[]>([]);
  const [activeQuestion, setActiveQuestion] = useState<any | null>(null);
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<string>>(new Set());
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [answerResult, setAnswerResult] = useState<"correct" | "incorrect" | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const saveIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Core utilities first
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const resetControlsTimer = useCallback(() => {
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    setShowControls(true);
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    }
  }, [isPlaying]);

  const loadSavedProgress = useCallback(async () => {
    if (!videoUrl) return;
    
    const result = await getVideoProgress(lectureId);
    if (result.success && result.data?.last_position_seconds > 0) {
      const pos = result.data.last_position_seconds;
      if (videoRef.current) {
        videoRef.current.currentTime = pos;
        setCurrentTime(pos);
        setLastSavedPosition(pos);
      }
    }
  }, [lectureId, videoUrl]);

  const handleSaveProgress = useCallback(async () => {
    if (!videoUrl || duration === 0) return;
    
    const watchTime = Math.floor(currentTime);
    await saveVideoProgress(
      lectureId,
      watchTime,
      Math.floor(currentTime),
      Math.floor(duration)
    );
    setLastSavedPosition(currentTime);
  }, [lectureId, videoUrl, currentTime, duration]);

  const checkSystem = useCallback(async () => {
    const result = await checkVideoSystem();
    if (result.success) {
      setSystemStatus(result.data);
    }
  }, []);

  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
    resetControlsTimer();
  }, [isPlaying, resetControlsTimer]);

  const seek = useCallback((time: number) => {
    if (!videoRef.current) return;
    const newTime = Math.max(0, Math.min(time, duration));
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    resetControlsTimer();
  }, [duration, resetControlsTimer]);

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    
    if (!isFullscreen) {
      containerRef.current.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    setIsFullscreen(!isFullscreen);
    resetControlsTimer();
  }, [isFullscreen, resetControlsTimer]);

  // 2. Lifecycle Effects
  useEffect(() => {
    const init = async () => {
      if (canManage) await checkSystem();
      await loadSavedProgress();
      
      // Fetch questions for interactive video
      try {
        const token = await ensureBrowserAccessToken();
        const res = await fetch(apiUrl(`/api/lectures/${lectureId}/questions`), {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.data?.length > 0) {
            // Randomly assign timestamps to questions for demo purposes
            // In a real app, these would be saved in the database
            const qWithTime = data.data.map((q: any, i: number) => ({
              ...q,
              // Distribute questions every 30 seconds for demo
              timestamp: (i + 1) * 30
            }));
            setQuestions(qWithTime);
          }
        }
      } catch (err) {
        console.error("Failed to load questions", err);
      }
    };
    init();
  }, [canManage, checkSystem, loadSavedProgress, lectureId]);

  // Auto-save progress every 10 seconds while playing
  useEffect(() => {
    if (videoUrl && duration > 0 && isPlaying) {
      saveIntervalRef.current = setInterval(async () => {
        if (Math.abs(currentTime - lastSavedPosition) > 10) {
          await handleSaveProgress();
        }
      }, 10000);
    } else {
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current);
      }
    }
    
    return () => {
      if (saveIntervalRef.current) {
        clearInterval(saveIntervalRef.current);
      }
    };
  }, [videoUrl, duration, isPlaying, currentTime, lastSavedPosition, handleSaveProgress]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!videoRef.current) return;
      
      switch (e.key) {
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
          e.preventDefault();
          seek(currentTime - 10);
          break;
        case "ArrowRight":
          e.preventDefault();
          seek(currentTime + 10);
          break;
        case "ArrowUp":
          e.preventDefault();
          setVolume(Math.min(1, volume + 0.1));
          break;
        case "ArrowDown":
          e.preventDefault();
          setVolume(Math.max(0, volume - 0.1));
          break;
        case "f":
          toggleFullscreen();
          break;
        case "m":
          setVolume(volume === 0 ? 1 : 0);
          break;
        case "1": case "2": case "3": case "4":
          setPlaybackRate(Number(e.key) * 0.5);
          break;
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentTime, volume, togglePlay, seek, toggleFullscreen]);

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const time = videoRef.current.currentTime;
    setCurrentTime(time);

    // Interactive Video Logic
    if (questions.length > 0 && isPlaying) {
      const q = questions.find(q => 
        Math.abs(q.timestamp - time) < 0.5 && 
        !answeredQuestions.has(q.id)
      );
      if (q) {
        videoRef.current.pause();
        setIsPlaying(false);
        setActiveQuestion(q);
        setSelectedAnswer(null);
        setAnswerResult(null);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (!videoRef.current) return;
    setDuration(videoRef.current.duration);
  };

  const handleEnded = async () => {
    setIsPlaying(false);
    setShowControls(true);
    // Save final progress when video ends
    await handleSaveProgress();
  };

  // Poll job status
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (jobId && !videoUrl) {
      interval = setInterval(async () => {
        const result = await getVideoJobStatus(jobId);
        if (result.success && result.data) {
          const status = result.data.status;
          if (status === "completed") {
            setVideoUrl(result.data.output_video_url);
            setLoading(false);
            setStatusMsg("Video đã được tạo thành công!");
            clearInterval(interval);
          } else if (status === "failed") {
            setError(result.data.error_message || "Đã xảy ra lỗi khi tạo video");
            setLoading(false);
            setStatusMsg("");
            clearInterval(interval);
          } else if (status === "processing" || status === "queued") {
            setStatusMsg(`⏳ Đang xử lý: ${status === "queued" ? "chờ..." : "lip-sync..."}`);
          }
        }
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [jobId, videoUrl]);

  // Update video element volume and rate when state changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  async function handleGenerateScript() {
    setGeneratingScript(true);
    setError(null);
    setScriptText(""); // Clear previous text
    try {
      const token = await ensureBrowserAccessToken();
      const res = await fetch(apiUrl(`/api/lectures/${lectureId}/generate-script-stream`), {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Không thể kết nối đến AI");
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder("utf-8");

      if (!reader) throw new Error("Browser doesn't support streaming");

      let done = false;
      let fullText = "";

      while (!done) {
        const { value, done: doneReading } = await reader.read();
        done = doneReading;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const dataStr = line.substring(6).trim();
              if (dataStr) {
                try {
                  const dataObj = JSON.parse(dataStr);
                  if (dataObj.error) {
                    throw new Error(dataObj.error);
                  }
                  if (dataObj.text) {
                    // Unescape newlines
                    const newText = dataObj.text.replace(/\\n/g, "\n");
                    fullText += newText;
                    setScriptText(fullText);
                  }
                  if (dataObj.done) {
                    done = true;
                  }
                } catch (e) {
                  // Incomplete JSON chunk, skip
                }
              }
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi khi sinh kịch bản");
    } finally {
      setGeneratingScript(false);
    }
  }

  async function handleCreateVideo() {
    if (!scriptText.trim()) {
      setError("Vui lòng nhập kịch bản video");
      return;
    }
    if (!teacherImageUrl.trim()) {
      setError("Vui lòng nhập URL ảnh giáo viên");
      return;
    }

    // Validate image URL format
    const imageUrl = teacherImageUrl.trim().toLowerCase();
    if (!imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
      setError("URL ảnh phải bắt đầu bằng http:// hoặc https://");
      return;
    }
    const validExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
    const hasValidExt = validExtensions.some(ext => imageUrl.endsWith(ext));
    if (!hasValidExt) {
      setError(`Định dạng ảnh không hỗ trợ. Chỉ chấp nhận: ${validExtensions.join(', ')}`);
      return;
    }

    setError(null);
    setLoading(true);
    setStatusMsg("⏳ Đang gửi yêu cầu...");

    const options: { language: string; voice?: string } = { language };
    if (voice) options.voice = voice;

    const result = await createVideoJob(lectureId, scriptText, teacherImageUrl, options);
    if (result.error) {
      setError(result.error);
      setLoading(false);
      setStatusMsg("");
    } else if (result.success && result.data?.job_id) {
      setJobId(result.data.job_id);
      setStatusMsg("✅ Đã nhận yêu cầu! Đang tạo video (2-5 phút)...");
    }
  }

  const voices = language === "vi" 
    ? [
        { id: "vi-VN-HoaiMyNeural", name: "Hoài My (Nữ)" },
        { id: "vi-VN-NamMinhNeural", name: "Nam Minh (Nam)" },
      ]
    : [
        { id: "en-US-AvaNeural", name: "Ava (Nữ)" },
        { id: "en-US-AndrewNeural", name: "Andrew (Nam)" },
      ];

  const speedOptions = [0.5, 0.75, 1, 1.25, 1.5, 2];

  return (
    <div className="lec-section">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <p className="db-section-title" style={{ marginBottom: 0 }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign: "middle", marginRight: 6}}>
            <polygon points="23 7 16 12 23 17 23 7"/>
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
          </svg>
          {canManage ? "Video Bài Giảng (AI Lip-sync)" : "Video Bài Giảng"}
        </p>
        
        {canManage && systemStatus && (
          <span style={{ fontSize: "0.75rem", color: systemStatus.ffmpeg_available ? "#4ade80" : "#fbbf24" }}>
            {systemStatus.ffmpeg_available ? "✅ FFmpeg" : "⚠️ Không có FFmpeg"}
          </span>
        )}
      </div>

      {error && (
        <div className="auth-alert-error" style={{ marginBottom: 16 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
             <circle cx="12" cy="12" r="10"/>
             <line x1="12" y1="8" x2="12" y2="12"/>
             <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          {error}
        </div>
      )}

      {/* VIDEO PLAYER */}
      {videoUrl && (
        <div 
          ref={containerRef}
          style={{ 
            marginTop: 20, 
            position: "relative",
            background: "#000",
            borderRadius: "12px",
            overflow: "hidden",
          }}
          onMouseMove={resetControlsTimer}
          onMouseLeave={() => isPlaying && setShowControls(false)}
        >
          <video
            ref={videoRef}
            src={videoUrl}
            className="lec-video-el"
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={handleEnded}
            onClick={togglePlay}
            playsInline
          />
          
          {/* Interactive Quiz Overlay */}
          {activeQuestion && (
            <div className="absolute inset-0 bg-black/80 flex items-center justify-center p-6 z-50 animate-in fade-in zoom-in duration-200">
              <div className="bg-white dark:bg-[#12141c] p-6 max-w-lg w-full border border-gray-200 dark:border-gray-800 shadow-[4px_4px_0px_#e5e7eb] dark:shadow-[4px_4px_0px_#1f2937]">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-sm font-bold text-blue-600 dark:text-blue-400">🔥 Câu hỏi tương tác</span>
                </div>
                <h3 className="text-lg font-bold mb-6 text-gray-900 dark:text-white leading-snug">
                  {activeQuestion.content}
                </h3>
                <div className="space-y-3 mb-6">
                  {activeQuestion.options?.map((opt: string, i: number) => {
                    const isSelected = selectedAnswer === opt;
                    const isCorrect = opt === activeQuestion.correct_answer;
                    const showCorrect = answerResult && isCorrect;
                    const showWrong = answerResult && isSelected && !isCorrect;
                    
                    let borderClass = "border-gray-200 dark:border-gray-800 hover:border-gray-400";
                    let bgClass = "bg-white dark:bg-black";
                    
                    if (showCorrect) {
                      borderClass = "border-green-500";
                      bgClass = "bg-green-50 dark:bg-green-900/20";
                    } else if (showWrong) {
                      borderClass = "border-red-500";
                      bgClass = "bg-red-50 dark:bg-red-900/20";
                    } else if (isSelected) {
                      borderClass = "border-blue-500";
                      bgClass = "bg-blue-50 dark:bg-blue-900/20";
                    }

                    return (
                      <button
                        key={i}
                        disabled={answerResult !== null}
                        onClick={() => setSelectedAnswer(opt)}
                        className={`w-full text-left p-4 border ${borderClass} ${bgClass} transition-all font-medium text-sm text-gray-800 dark:text-gray-200 disabled:opacity-90 disabled:cursor-default`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                
                {answerResult && activeQuestion.explanation && (
                  <div className={`p-4 mb-6 border ${answerResult === "correct" ? "border-green-200 bg-green-50/50 dark:border-green-900 dark:bg-green-900/10 text-green-800 dark:text-green-400" : "border-red-200 bg-red-50/50 dark:border-red-900 dark:bg-red-900/10 text-red-800 dark:text-red-400"} text-sm`}>
                    <p className="font-bold mb-1">{answerResult === "correct" ? "Chính xác!" : "Sai rồi!"}</p>
                    <p>{activeQuestion.explanation}</p>
                  </div>
                )}

                <div className="flex justify-end gap-3">
                  {!answerResult ? (
                    <button 
                      disabled={!selectedAnswer}
                      className="px-6 py-2.5 bg-black dark:bg-white text-white dark:text-black font-bold text-sm disabled:opacity-50 hover:opacity-90 transition-opacity"
                      onClick={() => {
                        setAnswerResult(selectedAnswer === activeQuestion.correct_answer ? "correct" : "incorrect");
                      }}
                    >
                      Trả lời
                    </button>
                  ) : (
                    <button 
                      className="px-6 py-2.5 border border-black dark:border-white text-black dark:text-white font-bold text-sm hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                      onClick={() => {
                        setAnsweredQuestions(new Set(answeredQuestions).add(activeQuestion.id));
                        setActiveQuestion(null);
                        videoRef.current?.play();
                        setIsPlaying(true);
                      }}
                    >
                      Tiếp tục xem video
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {/* Watermark Overlay */}
          <div 
            style={{
              position: "absolute",
              top: "40%",
              left: 0,
              right: 0,
              pointerEvents: "none",
              opacity: 0.15,
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              transform: "rotate(-15deg)",
              userSelect: "none",
              zIndex: 10
            }}
          >
            <p style={{ 
              fontSize: "clamp(2rem, 5vw, 4rem)", 
              fontWeight: 800, 
              color: "white", 
              textShadow: "2px 2px 8px rgba(0,0,0,0.8)",
              whiteSpace: "nowrap",
              margin: 0
            }}>
              AI CLASS ROOM
            </p>
          </div>

          {/* Controls Overlay */}
          <div 
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              background: "linear-gradient(transparent, rgba(0,0,0,0.8))",
              padding: "40px 16px 16px",
              opacity: showControls ? 1 : 0,
              transition: "opacity 0.3s",
            }}
          >
            {/* Progress Bar */}
            <div 
              style={{ 
                height: 4, 
                background: "rgba(255,255,255,0.3)", 
                borderRadius: 2,
                cursor: "pointer",
                marginBottom: 12,
              }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const percent = (e.clientX - rect.left) / rect.width;
                seek(percent * duration);
              }}
            >
              <div style={{
                height: "100%",
                width: duration ? `${(currentTime / duration) * 100}%` : "0%",
                background: "#4ade80",
                borderRadius: 2,
              }} />
            </div>
            
            {/* Control Buttons */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button onClick={togglePlay} style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", fontSize: "1.25rem" }}>
                {isPlaying ? "⏸" : "▶️"}
              </button>
              
              <button onClick={() => seek(currentTime - 10)} style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer" }}>
                -10s
              </button>
              
              <button onClick={() => seek(currentTime + 10)} style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer" }}>
                +10s
              </button>
              
              <span style={{ color: "#fff", fontSize: "0.85rem", fontFamily: "monospace" }}>
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
              
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <button onClick={() => setVolume(volume === 0 ? 1 : 0)} style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer" }}>
                  {volume === 0 ? "🔇" : "🔊"}
                </button>
                <input type="range" min="0" max="1" step="0.1" value={volume} onChange={(e) => setVolume(Number(e.target.value))} style={{ width: 60 }} />
              </div>
              
              <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: "#fff", fontSize: "0.75rem" }}>Speed:</span>
                {speedOptions.map((speed) => (
                  <button
                    key={speed}
                    onClick={() => {
                      setPlaybackRate(speed);
                      if (videoRef.current) videoRef.current.playbackRate = speed;
                    }}
                    style={{
                      background: playbackRate === speed ? "#4ade80" : "transparent",
                      border: "1px solid rgba(255,255,255,0.3)",
                      color: playbackRate === speed ? "#000" : "#fff",
                      borderRadius: 4,
                      padding: "2px 6px",
                      fontSize: "0.75rem",
                      cursor: "pointer",
                    }}
                  >
                    {speed}x
                  </button>
                ))}
              </div>
              
              <button onClick={toggleFullscreen} style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer" }}>
                {isFullscreen ? "⛶" : "⛶"}
              </button>
            </div>
          </div>
          
          {/* Keyboard Help */}
          <div style={{ position: "absolute", top: 10, right: 10, fontSize: "0.7rem", color: "rgba(255,255,255,0.5)", opacity: showControls ? 1 : 0, transition: "opacity 0.3s" }}>
            Space: Play | ←→: Seek | F: Fullscreen | M: Mute | 1-4: Speed
          </div>
        </div>
      )}

      {/* Student empty state when no video yet */}
      {!videoUrl && !canManage && (
        <div style={{ padding: "40px 20px", textAlign: "center", color: "var(--neutral-500)", fontSize: "0.9rem" }}>
          Giảng viên chưa đăng video cho bài giảng này.
        </div>
      )}

      {/* VIDEO CREATION FORM — teacher/admin only */}
      {!videoUrl && canManage && (
        <div style={{ background: "rgba(255,255,255,0.02)", padding: 20, borderRadius: 12, border: "1px solid rgba(255,255,255,0.05)" }}>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <label className="form-label" style={{ marginBottom: 0 }}>Kịch bản Video (Script)</label>
              <button 
                type="button"
                onClick={handleGenerateScript}
                disabled={generatingScript || loading}
                className="l-btn-secondary"
                style={{ padding: "4px 10px", fontSize: "0.75rem", display: "flex", alignItems: "center", gap: 4 }}
              >
                {generatingScript ? <span className="form-spinner" style={{width: 12, height: 12}} /> : "✨ Sinh kịch bản bằng AI"}
              </button>
            </div>
            <textarea
              className="form-input form-textarea"
              rows={5}
              placeholder="Nhập nội dung bài giảng để chuyển đổi thành video..."
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              disabled={loading}
            />
            <p style={{ fontSize: "0.75rem", color: "var(--neutral-400)" }}>
              {scriptText.length}/10000 ký tự
            </p>
          </div>
          
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">Ảnh Giáo Viên</label>
            <input type="url" className="form-input" placeholder="https://example.com/avatar.jpg" value={teacherImageUrl} onChange={(e) => setTeacherImageUrl(e.target.value)} disabled={loading} />
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Ngôn ngữ</label>
              <select className="form-input" value={language} onChange={(e) => { setLanguage(e.target.value); setVoice(""); }} disabled={loading}>
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
              </select>
            </div>
            
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Giọng đọc</label>
              <select className="form-input" value={voice} onChange={(e) => setVoice(e.target.value)} disabled={loading}>
                <option value="">Mặc định</option>
                {voices.map((v) => (<option key={v.id} value={v.id}>{v.name}</option>))}
              </select>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button onClick={handleCreateVideo} disabled={loading || !scriptText.trim() || !teacherImageUrl.trim()} className="l-btn-primary">
              {loading ? <span className="form-spinner" /> : "🎬 Tạo Video"}
            </button>
            {statusMsg && <span style={{ color: "var(--neutral-400)", fontSize: "0.85rem" }}>{statusMsg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}