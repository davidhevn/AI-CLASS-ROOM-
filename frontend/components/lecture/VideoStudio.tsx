"use client";

import { useState, useEffect } from "react";
import { createVideoJob, getVideoJobStatus } from "@/app/actions/video";

interface Props {
  lectureId: string;
  initialVideoUrl?: string;
}

export default function VideoStudio({ lectureId, initialVideoUrl }: Props) {
  const [videoUrl, setVideoUrl] = useState<string | null>(initialVideoUrl || null);
  const [scriptText, setScriptText] = useState("");
  const [teacherImageUrl, setTeacherImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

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
          } else {
            setStatusMsg(`Hệ thống đang xử lý: ${status}...`);
          }
        }
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [jobId, videoUrl]);

  async function handleCreateVideo() {
    if (!scriptText || !teacherImageUrl) {
      setError("Vui lòng nhập kịch bản và URL ảnh giáo viên");
      return;
    }
    setError(null);
    setLoading(true);
    setStatusMsg("Đang gửi yêu cầu tạo video...");

    const result = await createVideoJob(lectureId, scriptText, teacherImageUrl);
    if (result.error) {
      setError(result.error);
      setLoading(false);
      setStatusMsg("");
    } else if (result.success && result.data?.job_id) {
      setJobId(result.data.job_id);
      setStatusMsg("Đã gửi yêu cầu tạo video. Đang chờ xử lý...");
    }
  }

  return (
    <div className="lec-section">
      <p className="db-section-title" style={{ marginBottom: 12 }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{verticalAlign: "middle", marginRight: 6}}>
          <polygon points="23 7 16 12 23 17 23 7"/>
          <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
        </svg>
        Video Bài Giảng (Lip-sync)
      </p>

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

      {videoUrl ? (
        <div style={{ marginTop: 20 }}>
          <p style={{ fontWeight: 600, marginBottom: 8, color: "#fff" }}>Kết quả Video:</p>
          <video
            controls
            src={videoUrl}
            style={{ width: "100%", maxWidth: "600px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)" }}
          />
        </div>
      ) : (
        <div style={{ background: "rgba(255,255,255,0.02)", padding: 20, borderRadius: 12, border: "1px solid rgba(255,255,255,0.05)" }}>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ color: "#fff" }}>Kịch bản Video (Script)</label>
            <textarea
              className="form-input form-textarea"
              rows={4}
              placeholder="Nhập nội dung bài giảng để chuyển đổi thành giọng nói..."
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              disabled={loading}
            />
          </div>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ color: "#fff" }}>URL Ảnh Giáo Viên</label>
            <input
              type="text"
              className="form-input"
              placeholder="https://example.com/avatar.jpg"
              value={teacherImageUrl}
              onChange={(e) => setTeacherImageUrl(e.target.value)}
              disabled={loading}
            />
            <p style={{ fontSize: "0.75rem", color: "var(--neutral-400)", marginTop: 4 }}>
              * Cần một URL ảnh hợp lệ (chụp chính diện, rõ mặt) để xử lý Lip-sync.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              onClick={handleCreateVideo}
              disabled={loading}
              className="l-btn-primary"
              style={{ width: "auto" }}
            >
              {loading ? <span className="form-spinner" /> : "Tạo Video"}
            </button>
            {statusMsg && <span style={{ color: "var(--neutral-400)", fontSize: "0.85rem" }}>{statusMsg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
