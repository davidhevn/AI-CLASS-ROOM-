"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createVideoJob, getVideoJobStatus, checkVideoSystem, saveVideoProgress, getVideoProgress } from "@/app/actions/video";

interface Props {
  lectureId: string;
  initialVideoUrl?: string;
}

export default function VideoStudio({ lectureId, initialVideoUrl }: Props) {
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
  
  // Video player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  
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
      await checkSystem();
      await loadSavedProgress();
    };
    init();
  }, [checkSystem, loadSavedProgress]);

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
    setCurrentTime(videoRef.current.currentTime);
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
          Video Bài Giảng (AI Lip-sync)
        </p>
        
        {systemStatus && (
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
            className="video-player"
            style={{ 
              width: "100%", 
              display: "block",
              cursor: showControls ? "default" : "none",
            }}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={handleEnded}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onClick={togglePlay}
          />
          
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

      {/* VIDEO CREATION FORM */}
      {!videoUrl && (
        <div style={{ background: "rgba(255,255,255,0.02)", padding: 20, borderRadius: 12, border: "1px solid rgba(255,255,255,0.05)" }}>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label">Kịch bản Video (Script)</label>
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