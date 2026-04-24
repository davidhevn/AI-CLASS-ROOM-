"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const BLOOM_COLORS: Record<string, string> = {
  remember: "#6366f1",
  understand: "#0ea5e9",
  apply: "#10b981",
  analyze: "#f59e0b",
  evaluate: "#ef4444",
  create: "#ec4899",
};

const TYPE_LABELS: Record<string, string> = {
  mcq: "Trắc nghiệm",
  true_false: "Đúng/Sai",
  short_answer: "Trả lời ngắn",
};

interface Question {
  id?: string;
  content: string;
  type: string;
  bloom_level: string;
  options: string[] | null;
  correct_answer: string;
  explanation: string | null;
  difficulty: number;
  created_at?: string;
}

interface Props {
  questions: Question[];
  onDelete: (id: string) => void;
  onUpdate: (id: string, data: Partial<Question>) => void;
}

export default function QuestionBankTable({ questions, onDelete, onUpdate }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editCorrect, setEditCorrect] = useState("");
  const [editExplanation, setEditExplanation] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>("");
  const [filterBloom, setFilterBloom] = useState<string>("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  // Filter
  const filtered = questions.filter((q) => {
    if (filterType && q.type !== filterType) return false;
    if (filterBloom && q.bloom_level !== filterBloom) return false;
    return true;
  });

  async function getToken() {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || "";
  }

  function startEdit(q: Question) {
    setEditingId(q.id || null);
    setEditContent(q.content);
    setEditCorrect(q.correct_answer);
    setEditExplanation(q.explanation || "");
  }

  async function saveEdit(q: Question) {
    setSavingId(q.id || null);
    try {
      const token = await getToken();
      const body: Record<string, string> = {};
      if (editContent !== q.content) body.content = editContent;
      if (editCorrect !== q.correct_answer) body.correct_answer = editCorrect;
      if (editExplanation !== (q.explanation || "")) body.explanation = editExplanation;

      if (Object.keys(body).length === 0) {
        setEditingId(null);
        return;
      }

      const res = await fetch(`${apiUrl}/api/questions/${q.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (res.ok && data.success && q.id) {
        onUpdate(q.id, body);
      }
    } catch { /* silent */ }
    setSavingId(null);
    setEditingId(null);
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const token = await getToken();
      const res = await fetch(`${apiUrl}/api/questions/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onDelete(id);
      }
    } catch { /* silent */ }
    setDeletingId(null);
    setDeleteConfirmId(null);
  }

  if (questions.length === 0) {
    return (
      <div className="qb-empty">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.3 }}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
          <line x1="16" y1="17" x2="8" y2="17"/>
          <polyline points="10 9 9 9 8 9"/>
        </svg>
        <p style={{ color: "var(--neutral-400)", fontSize: "0.85rem", marginTop: 8 }}>
          Chưa có câu hỏi nào. Sử dụng panel phía trên để sinh câu hỏi bằng AI.
        </p>
      </div>
    );
  }

  return (
    <div className="qb-root">
      {/* Filter bar */}
      <div className="qb-filter-bar">
        <div className="qb-filter-group">
          <span className="qb-filter-label">Loại:</span>
          <select className="qb-filter-select" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="mcq">Trắc nghiệm</option>
            <option value="true_false">Đúng/Sai</option>
            <option value="short_answer">Trả lời ngắn</option>
          </select>
        </div>
        <div className="qb-filter-group">
          <span className="qb-filter-label">Bloom:</span>
          <select className="qb-filter-select" value={filterBloom} onChange={(e) => setFilterBloom(e.target.value)}>
            <option value="">Tất cả</option>
            {Object.keys(BLOOM_COLORS).map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
        <span className="qb-count">{filtered.length} / {questions.length} câu</span>
        <div className="qb-export-group">
          <button
            className="qb-btn qb-btn--export"
            id="btn-export-json"
            onClick={() => {
              const exportData = filtered.map(q => ({
                content: q.content,
                type: q.type,
                bloom_level: q.bloom_level,
                options: q.options,
                correct_answer: q.correct_answer,
                explanation: q.explanation,
                difficulty: q.difficulty,
              }));
              const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `questions_${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            JSON
          </button>
          <button
            className="qb-btn qb-btn--export"
            id="btn-export-csv"
            onClick={() => {
              const headers = ["Nội dung", "Loại", "Bloom Level", "Đáp án đúng", "Giải thích", "Độ khó", "Lựa chọn"];
              const rows = filtered.map(q => [
                `"${(q.content || "").replace(/"/g, '""')}"`,
                q.type,
                q.bloom_level,
                `"${(q.correct_answer || "").replace(/"/g, '""')}"`,
                `"${(q.explanation || "").replace(/"/g, '""')}"`,
                q.difficulty,
                `"${(q.options || []).join(" | ")}"`,
              ]);
              const csv = "\uFEFF" + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
              const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `questions_${new Date().toISOString().slice(0, 10)}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            CSV
          </button>
        </div>
      </div>

      {/* Question list */}
      <div className="qb-list">
        {filtered.map((q, idx) => {
          const isExpanded = expandedId === q.id;
          const isEditing = editingId === q.id;
          const isDeleting = deleteConfirmId === q.id;
          const bloomColor = BLOOM_COLORS[q.bloom_level] || "#888";

          return (
            <div key={q.id || idx} className={`qb-card ${isExpanded ? "qb-card--expanded" : ""}`}>
              {/* Header */}
              <div className="qb-card-header" onClick={() => setExpandedId(isExpanded ? null : (q.id || null))}>
                <span className="qb-card-num">{idx + 1}</span>
                <div className="qb-card-body">
                  {isEditing ? (
                    <textarea
                      className="qb-edit-textarea"
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      rows={2}
                    />
                  ) : (
                    <p className="qb-card-content">{q.content}</p>
                  )}
                  <div className="qb-card-tags">
                    <span className="qb-tag qb-tag--type">{TYPE_LABELS[q.type] || q.type}</span>
                    <span className="qb-tag" style={{ background: bloomColor + "22", color: bloomColor, borderColor: bloomColor + "44" }}>
                      {q.bloom_level}
                    </span>
                    <span className="qb-tag qb-tag--diff">
                      {"★".repeat(q.difficulty)}{"☆".repeat(5 - q.difficulty)}
                    </span>
                  </div>
                </div>
                <svg className={`qb-chevron ${isExpanded ? "qb-chevron--open" : ""}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </div>

              {/* Expanded content */}
              {isExpanded && (
                <div className="qb-card-details">
                  {/* Options */}
                  {q.options && q.options.length > 0 && (
                    <div className="qb-options">
                      {q.options.map((opt, oi) => {
                        const letter = opt.charAt(0);
                        const isCorrect = q.correct_answer.trim().toUpperCase() === letter.toUpperCase() ||
                                          q.correct_answer.trim() === opt;
                        return (
                          <div key={oi} className={`qb-option ${isCorrect ? "qb-option--correct" : ""}`}>
                            {isCorrect && (
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12"/>
                              </svg>
                            )}
                            <span>{opt}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Correct answer (non-MCQ) */}
                  {(!q.options || q.options.length === 0) && (
                    <div className="qb-correct-box">
                      <strong>Đáp án:</strong>
                      {isEditing ? (
                        <textarea
                          className="qb-edit-textarea"
                          value={editCorrect}
                          onChange={(e) => setEditCorrect(e.target.value)}
                          rows={2}
                        />
                      ) : (
                        <span>{q.correct_answer}</span>
                      )}
                    </div>
                  )}

                  {/* Explanation */}
                  {(q.explanation || isEditing) && (
                    <div className="qb-explanation">
                      <strong>Giải thích:</strong>
                      {isEditing ? (
                        <textarea
                          className="qb-edit-textarea"
                          value={editExplanation}
                          onChange={(e) => setEditExplanation(e.target.value)}
                          rows={2}
                        />
                      ) : (
                        <span>{q.explanation}</span>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="qb-actions">
                    {isEditing ? (
                      <>
                        <button className="qb-btn qb-btn--save" onClick={() => saveEdit(q)} disabled={savingId === q.id}>
                          {savingId === q.id ? (
                            <span className="form-spinner" style={{ width: 12, height: 12 }} />
                          ) : (
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="20 6 9 17 4 12"/>
                            </svg>
                          )}
                          Lưu
                        </button>
                        <button className="qb-btn qb-btn--cancel" onClick={() => setEditingId(null)}>Hủy</button>
                      </>
                    ) : (
                      <>
                        <button className="qb-btn qb-btn--edit" onClick={(e) => { e.stopPropagation(); startEdit(q); }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                          </svg>
                          Sửa
                        </button>
                        {isDeleting ? (
                          <div className="qb-delete-confirm">
                            <span style={{ fontSize: "0.75rem", color: "var(--neutral-400)" }}>Xóa câu này?</span>
                            <button className="qb-btn qb-btn--danger" onClick={() => q.id && handleDelete(q.id)} disabled={deletingId === q.id}>
                              {deletingId === q.id ? <span className="form-spinner" style={{ width: 12, height: 12 }} /> : "Xóa"}
                            </button>
                            <button className="qb-btn qb-btn--cancel" onClick={() => setDeleteConfirmId(null)}>Không</button>
                          </div>
                        ) : (
                          <button className="qb-btn qb-btn--danger" onClick={(e) => { e.stopPropagation(); setDeleteConfirmId(q.id || null); }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6"/>
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                              <path d="M10 11v6M14 11v6"/>
                              <path d="M9 6V4h6v2"/>
                            </svg>
                            Xóa
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
