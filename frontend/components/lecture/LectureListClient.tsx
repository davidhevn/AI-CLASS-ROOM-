"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { filterLectures } from "@/lib/lectures/filters";

interface Lecture {
  id: string;
  title: string;
  description?: string;
  embedding_status?: string;
  created_at: string;
  profiles?: { full_name?: string } | null;
}

interface Props {
  lectures: Lecture[];
  isTeacher: boolean;
}

const STATUS_OPTIONS = [
  { value: "", label: "Tất cả trạng thái" },
  { value: "done", label: "Sẵn sàng" },
  { value: "processing", label: "Đang xử lý" },
  { value: "pending", label: "Chờ xử lý" },
  { value: "failed", label: "Lỗi" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Mới nhất" },
  { value: "oldest", label: "Cũ nhất" },
  { value: "alpha_asc", label: "A → Z" },
  { value: "alpha_desc", label: "Z → A" },
];

export default function LectureListClient({ lectures, isTeacher }: Props) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [filtered, setFiltered] = useState<Lecture[]>(lectures);

  const applyFilters = useCallback(() => {
    setFiltered(filterLectures(lectures, query, status, sort));
  }, [lectures, query, status, sort]);

  useEffect(() => {
    applyFilters();
  }, [applyFilters]);

  const statusLabel = (s?: string) => {
    if (s === "done") return "Sẵn sàng";
    if (s === "processing") return "Đang xử lý";
    if (s === "queued") return "Đã xếp hàng";
    if (s === "failed") return "Lỗi";
    return "Chờ xử lý";
  };

  return (
    <div className="db-content">
      {/* Search & Filter Bar */}
      <div className="lec-filter-bar">
        <div className="lec-search-wrap">
          <svg className="lec-search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            id="lec-search-input"
            className="lec-search-input"
            type="text"
            placeholder="Tìm theo tên, mô tả, giảng viên..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button className="lec-search-clear" onClick={() => setQuery("")} aria-label="Xoá tìm kiếm">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          )}
        </div>

        <select
          id="lec-filter-status"
          className="lec-filter-select"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        <select
          id="lec-filter-sort"
          className="lec-filter-select"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>

        <span className="lec-count-badge">
          {filtered.length}/{lectures.length} bài
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="lec-empty">
          <div className="lec-empty-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
          </div>
          <h3 className="lec-empty-title">Không tìm thấy kết quả</h3>
          <p className="lec-empty-desc">Thử thay đổi từ khoá hoặc bộ lọc.</p>
          <button className="lec-btn-create" onClick={() => { setQuery(""); setStatus(""); }}>
            Xoá bộ lọc
          </button>
        </div>
      ) : (
        <div className="lec-grid">
          {filtered.map((lec) => (
            <Link
              key={lec.id}
              href={`/dashboard/lectures/${lec.id}`}
              className="lec-card"
              id={`lec-${lec.id}`}
            >
              <div className="lec-card-header">
                <div className="lec-card-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
                    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
                  </svg>
                </div>
                <span className={`lec-status lec-status--${lec.embedding_status || "pending"}`}>
                  {statusLabel(lec.embedding_status)}
                </span>
              </div>
              <h3 className="lec-card-title">
                {query ? highlightMatch(lec.title, query) : lec.title}
              </h3>
              {lec.description && (
                <p className="lec-card-desc">
                  {query ? highlightMatch(lec.description, query) : lec.description}
                </p>
              )}
              <div className="lec-card-footer">
                <span className="lec-card-meta">{lec.profiles?.full_name || ""}</span>
                <span className="lec-card-meta">
                  {new Date(lec.created_at).toLocaleDateString("vi-VN")}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// Helper: highlight matching text
function highlightMatch(text: string, query: string): React.ReactNode {
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="lec-highlight">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}
