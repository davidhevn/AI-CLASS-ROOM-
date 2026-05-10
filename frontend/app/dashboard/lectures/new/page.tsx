"use client";

export const runtime = "edge";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createLecture } from "@/app/actions/lectures";

export default function NewLecturePage() {
  const [error, setError]   = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(formData: FormData) {
    setLoading(true);
    setError(null);
    const result = await createLecture(formData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.success && result?.lectureId) {
      router.push(`/dashboard/lectures/${result.lectureId}`);
    }
  }

  return (
    <div className="db-main">
      <div className="db-topbar">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Link href="/dashboard/lectures" className="db-back-btn" id="btn-back">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 5l-7 7 7 7"/>
            </svg>
          </Link>
          <div>
            <p className="db-topbar-title">Tạo bài giảng mới</p>
            <p className="db-topbar-subtitle">Điền thông tin cơ bản cho bài giảng</p>
          </div>
        </div>
      </div>

      <div className="db-content">
        <div className="form-page-wrapper">
          {error && (
            <div className="auth-alert-error" id="create-error">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {error}
            </div>
          )}

          <form action={handleSubmit} className="form-page">
            <div className="form-group">
              <label htmlFor="title" className="form-label">Tên bài giảng *</label>
              <input
                id="title" name="title" type="text"
                placeholder="VD: Nhập môn Trí tuệ nhân tạo"
                required maxLength={200}
                className="form-input form-input--lg"
              />
            </div>

            <div className="form-group">
              <label htmlFor="description" className="form-label">Mô tả</label>
              <textarea
                id="description" name="description"
                placeholder="Mô tả ngắn về nội dung bài giảng..."
                rows={4}
                className="form-input form-textarea"
              />
            </div>

            <div className="form-info-box">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0, marginTop:1}}>
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <p>Sau khi tạo, bạn có thể upload tài liệu PDF/Word/PowerPoint để hệ thống AI trích xuất nội dung.</p>
            </div>

            <div className="form-page-actions">
              <button
                type="button"
                className="form-btn-cancel"
                onClick={() => router.back()}
                id="btn-cancel"
              >
                Hủy
              </button>
              <button
                type="submit"
                id="btn-create-lecture"
                className="form-submit"
                disabled={loading}
                style={{width: "auto", padding: "11px 28px"}}
              >
                {loading
                  ? <span className="form-spinner" />
                  : <>
                      Tạo bài giảng
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12h14M12 5l7 7-7 7"/>
                      </svg>
                    </>
                }
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
