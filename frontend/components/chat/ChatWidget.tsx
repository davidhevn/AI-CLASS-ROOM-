"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { apiUrl } from "@/lib/api";
import ReactMarkdown from "react-markdown";

interface SourceRef {
  chunk_index?: number;
  page_number?: number;
  similarity?: number;
  excerpt?: string;
  ord?: number;
}

interface ChatMsg {
  id?: string;
  role: "user" | "assistant";
  content: string;
  source_references?: SourceRef[] | null;
  created_at?: string;
  isStreaming?: boolean;
}

interface Props {
  lectureId: string;
  lectureTitle: string;
  embeddingStatus: string;
}

export default function ChatWidget({ lectureId, lectureTitle, embeddingStatus }: Props) {
  const [open, setOpen]           = useState(false);
  const [messages, setMessages]   = useState<ChatMsg[]>([]);
  const [input, setInput]         = useState("");
  const [sending, setSending]     = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const [expandedSource, setExpandedSource] = useState<string | null>(null);
  const messagesEndRef            = useRef<HTMLDivElement>(null);
  const inputRef                  = useRef<HTMLTextAreaElement>(null);

  const isReady = embeddingStatus === "done";

  const getToken = useCallback(async () => {
    const supabase = createClient();
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || "";
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const token = await getToken();
      const res = await fetch(apiUrl(`/api/chat/${lectureId}/history?limit=50`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setMessages(data.data?.messages || []);
      }
    } catch {
      /* silent */
    } finally {
      setHistoryLoaded(true);
    }
  }, [getToken, lectureId]);

  // Load history when widget opens for first time
  useEffect(() => {
    if (open && !historyLoaded && isReady) {
      loadHistory();
    }
  }, [open, historyLoaded, isReady, loadHistory]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 200);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const sendMessage = useCallback(async () => {
    const question = input.trim();
    if (!question || sending) return;

    setInput("");
    setError(null);

    // Optimistic user message
    const userMsg: ChatMsg = { role: "user", content: question };
    setMessages(prev => [...prev, userMsg]);

    // AI thinking placeholder
    const placeholderId = "thinking-" + Date.now();
    setMessages(prev => [...prev, { id: placeholderId, role: "assistant", content: "", isStreaming: true }]);
    setSending(true);

    try {
      const token = await getToken();
      const res = await fetch(apiUrl(`/api/chat/${lectureId}`), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: question, lecture_id: lectureId }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.detail || data.message || "Không thể nhận câu trả lời");
      }

      const aiMsg: ChatMsg = {
        role: "assistant",
        content: data.data?.reply || "",
        source_references: data.data?.sources || null,
        isStreaming: false,
      };

      // Replace placeholder with real answer
      setMessages(prev => prev.map(m => m.id === placeholderId ? aiMsg : m));
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Lỗi không xác định";
      setError(msg);
      // Remove placeholder
      setMessages(prev => prev.filter(m => m.id !== placeholderId));
    } finally {
      setSending(false);
    }
  }, [input, sending, getToken, lectureId]);

  const clearHistory = useCallback(async () => {
    try {
      const token = await getToken();
      await fetch(apiUrl(`/api/chat/${lectureId}/history`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setMessages([]);
    } catch {
      /* silent */
    }
  }, [getToken, lectureId]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <>
      {/* Floating toggle button */}
      <button
        id="btn-chat-toggle"
        className={`chat-fab ${open ? "chat-fab--open" : ""}`}
        onClick={() => setOpen(o => !o)}
        title="Hỏi AI về bài giảng"
      >
        {open ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
        )}
        {!open && messages.length > 0 && (
          <span className="chat-fab-badge">{messages.filter(m => m.role === "assistant").length}</span>
        )}
      </button>

      {/* Chat panel */}
      {open && (
        <div className="chat-panel" id="chat-panel">
          {/* Header */}
          <div className="chat-header">
            <div className="chat-header-left">
              <div className="chat-header-icon">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
              </div>
              <div>
                <p className="chat-header-title">AI Trợ giảng</p>
                <p className="chat-header-sub">{lectureTitle.slice(0, 30)}{lectureTitle.length > 30 ? "…" : ""}</p>
              </div>
            </div>
            <div className="chat-header-actions">
              {messages.length > 0 && (
                <button className="chat-clear-btn" onClick={clearHistory} title="Xóa lịch sử">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  </svg>
                </button>
              )}
              <button className="chat-close-btn" onClick={() => setOpen(false)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>

          {/* Not ready state */}
          {!isReady ? (
            <div className="chat-not-ready">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.3 }}>
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <p style={{ fontSize: "0.82rem", color: "var(--neutral-400)", textAlign: "center", marginTop: 8 }}>
                Bài giảng chưa có embeddings.
                <br/>Giảng viên cần tạo embeddings trước khi dùng chatbot.
              </p>
            </div>
          ) : (
            <>
              {/* Messages area */}
              <div className="chat-messages" id="chat-messages">
                {messages.length === 0 && (
                  <div className="chat-welcome">
                    <div className="chat-welcome-icon">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                      </svg>
                    </div>
                    <p className="chat-welcome-title">Xin chào! Tôi là AI Trợ giảng 👋</p>
                    <p className="chat-welcome-desc">
                      Hỏi tôi bất cứ điều gì về nội dung bài giảng này. Tôi sẽ trả lời dựa trên tài liệu của giảng viên.
                    </p>
                    <div className="chat-suggestions">
                      {[
                        "Tóm tắt nội dung chính của bài giảng",
                        "Khái niệm quan trọng nhất là gì?",
                        "Giải thích đơn giản hơn cho tôi",
                      ].map((s) => (
                        <button
                          key={s}
                          className="chat-suggestion"
                          onClick={() => { setInput(s); inputRef.current?.focus(); }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg, midx) => (
                  <div key={midx} className={`chat-msg chat-msg--${msg.role}`}>
                    {msg.role === "assistant" && (
                      <div className="chat-msg-avatar">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                        </svg>
                      </div>
                    )}
                    <div className="chat-msg-body">
                      {msg.isStreaming ? (
                        <div className="chat-typing">
                          <span /><span /><span />
                        </div>
                      ) : (
                        <>
                          {msg.role === "assistant" ? (
                            <div className="chat-msg-text chat-msg-text--markdown">
                              <ReactMarkdown
                                components={{
                                  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                                  ul: ({ children }) => <ul className="list-disc ml-4 mb-2 space-y-1">{children}</ul>,
                                  ol: ({ children }) => <ol className="list-decimal ml-4 mb-2 space-y-1">{children}</ol>,
                                  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                                  strong: ({ children }) => <strong className="font-bold text-white">{children}</strong>,
                                  code: ({ children }) => <code className="bg-neutral-800 px-1 rounded text-brand-300 text-[0.9em]">{children}</code>,
                                }}
                              >
                                {msg.content}
                              </ReactMarkdown>
                            </div>
                          ) : (
                            <p className="chat-msg-text">{msg.content}</p>
                          )}
                          
                          {/* Sources with expandable excerpts */}
                          {msg.source_references && msg.source_references.length > 0 && (
                            <div className="chat-sources">
                              <span className="chat-sources-label">Nguồn:</span>
                              <div className="chat-sources-list">
                                {msg.source_references.slice(0, 5).map((s, si) => {
                                  const key = `${midx}-${si}`;
                                  const label = s.ord
                                    ? `[${s.ord}]`
                                    : s.page_number
                                      ? `Trang ${s.page_number}`
                                      : `Đoạn ${(s.chunk_index ?? 0) + 1}`;
                                  const open = expandedSource === key;
                                  return (
                                    <div key={key} className="chat-source-item">
                                      <button
                                        type="button"
                                        className={`chat-source-chip ${open ? "chat-source-chip--open" : ""}`}
                                        onClick={() => setExpandedSource(open ? null : key)}
                                      >
                                        {label}
                                        {s.similarity ? ` (${(s.similarity * 100).toFixed(0)}%)` : ""}
                                      </button>
                                      {open && s.excerpt && (
                                        <p className="chat-source-excerpt">{s.excerpt}</p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}

                {error && (
                  <div className="chat-error">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}>
                      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    {error}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Input area */}
              <div className="chat-input-area">
                <textarea
                  ref={inputRef}
                  id="chat-input"
                  className="chat-input"
                  placeholder="Hỏi về nội dung bài giảng... (Enter để gửi)"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  disabled={sending}
                />
                <button
                  id="btn-chat-send"
                  className="chat-send-btn"
                  onClick={sendMessage}
                  disabled={!input.trim() || sending}
                >
                  {sending ? (
                    <span className="form-spinner" style={{ width: 14, height: 14 }} />
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
                    </svg>
                  )}
                </button>
              </div>
              <p className="chat-disclaimer">
                AI có thể mắc lỗi. Kiểm tra thông tin với giảng viên khi cần.
              </p>
            </>
          )}
        </div>
      )}
    </>
  );
}
