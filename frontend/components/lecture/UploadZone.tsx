"use client";

import { useState, useRef } from "react";
import { apiUrl } from "@/lib/api";

const MAX_UPLOAD_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB || "50");

interface UploadZoneProps {
  lectureId: string;
  onSuccess: (result: UploadResult) => void;
  onError: (msg: string) => void;
}

export interface UploadResult {
  status?: string;
  file_type: string;
  page_count: number;
  word_count: number;
  char_count: number;
  preview: string;
  pdf_url: string | null;
  max_upload_mb?: number;
}

export default function UploadZone({ lectureId, onSuccess, onError }: UploadZoneProps) {
  const [dragging, setDragging]   = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress]   = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "docx", "pptx"].includes(ext || "")) {
      onError("Chỉ chấp nhận PDF, DOCX, PPTX");
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      onError(`File quá lớn (tối đa ${MAX_UPLOAD_MB}MB)`);
      return;
    }

    setUploading(true);
    setProgress("Đang upload...");

    try {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Chưa đăng nhập");

      const formData = new FormData();
      formData.append("file", file);

      setProgress("Đang lưu tài liệu...");

      const res = await fetch(apiUrl(`/api/lectures/${lectureId}/upload`), {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.detail || data.message || "Upload thất bại");
      }

      setProgress("Đã xếp hàng xử lý...");
      onSuccess(data.data);
    } catch (e: unknown) {
      onError(e instanceof Error ? e.message : "Lỗi không xác định");
    } finally {
      setUploading(false);
      setTimeout(() => setProgress(""), 1500);
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  return (
    <div
      className={`upload-zone ${dragging ? "upload-zone--drag" : ""} ${uploading ? "upload-zone--loading" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      onClick={() => !uploading && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.pptx"
        style={{ display: "none" }}
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />

      {uploading ? (
        <div className="upload-zone-loading">
          <div className="upload-spinner" />
          <p className="upload-progress">{progress}</p>
        </div>
      ) : (
        <>
          <div className="upload-zone-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
          </div>
          <p className="upload-zone-title">
            {dragging ? "Thả file vào đây" : "Kéo thả hoặc nhấn để chọn file"}
          </p>
          <p className="upload-zone-desc">Hỗ trợ PDF, DOCX, PPTX · Tối đa {MAX_UPLOAD_MB}MB</p>
        </>
      )}
    </div>
  );
}
