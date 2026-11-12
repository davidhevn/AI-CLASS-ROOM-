"use client";

import { useEffect, useState } from "react";
import {
  formatLocaleTag,
  Link,
  useAuth,
  useLocale,
  useRouter,
} from "../../contexts";
import { trpc } from "../../trpc/client";
import { showToast, Toast } from "../../components/notebook/Toast";

type TeacherTab = "classes" | "students";

export function TeacherDashboardView() {
  const router = useRouter();
  const auth = useAuth();
  const { locale } = useLocale();
  const en = locale === "en";
  const utils = trpc.useUtils();

  const [tab, setTab] = useState<TeacherTab>("classes");
  const [searchQuery, setSearchQuery] = useState("");
  const [origin, setOrigin] = useState("");

  // Create class modal
  const [createClassOpen, setCreateClassOpen] = useState(false);
  const [classTitle, setClassTitle] = useState("");
  const [classDesc, setClassDesc] = useState("");

  // Create single student modal
  const [createStudentOpen, setCreateStudentOpen] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [studentPassword, setStudentPassword] = useState("");
  const [studentClassId, setStudentClassId] = useState("");

  // Batch create students modal
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchClassId, setBatchClassId] = useState("");
  const [batchText, setBatchText] = useState("");
  const [batchResult, setBatchResult] = useState<{
    created: { id: string; name: string; email: string }[];
    skipped: { email: string; reason: string }[];
  } | null>(null);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [resetPwVal, setResetPwVal] = useState("");

  // Enroll existing student in class
  const [enrollTargetId, setEnrollTargetId] = useState<string | null>(null);
  const [enrollClassId, setEnrollClassId] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const listQ = trpc.notebook.list.useQuery(undefined, {
    enabled: !!auth.user,
  });
  const statsQ = trpc.classroom.teacherDashboardStats.useQuery(undefined, {
    enabled: !!auth.user,
  });
  const studentsQ = trpc.classroom.listMyStudents.useQuery(undefined, {
    enabled: !!auth.user && tab === "students",
  });

  const createClassMut = trpc.notebook.create.useMutation({
    onSuccess: (created) => {
      utils.notebook.list.invalidate();
      utils.classroom.teacherDashboardStats.invalidate();
      setCreateClassOpen(false);
      setClassTitle("");
      setClassDesc("");
      router.push(`/teacher/classes/${created.id}`);
    },
    onError: (e) => showToast(e.message),
  });

  const deleteClassMut = trpc.notebook.delete.useMutation({
    onSuccess: () => {
      utils.notebook.list.invalidate();
      utils.classroom.teacherDashboardStats.invalidate();
      showToast(en ? "Class deleted" : "Đã xoá lớp học");
    },
    onError: (e) => showToast(e.message),
  });

  const createStudentMut = trpc.classroom.createStudentAccount.useMutation({
    onSuccess: () => {
      utils.classroom.listMyStudents.invalidate();
      utils.classroom.teacherDashboardStats.invalidate();
      setCreateStudentOpen(false);
      setStudentName("");
      setStudentEmail("");
      setStudentPassword("");
      setStudentClassId("");
      showToast(en ? "Student account created" : "Đã tạo tài khoản sinh viên");
    },
    onError: (e) => showToast(e.message),
  });

  const batchMut = trpc.classroom.createStudentsBatch.useMutation({
    onSuccess: (res) => {
      utils.classroom.listMyStudents.invalidate();
      utils.classroom.teacherDashboardStats.invalidate();
      setBatchResult(res);
      showToast(
        en
          ? `Created ${res.created.length}, skipped ${res.skipped.length}`
          : `Đã tạo ${res.created.length} tài khoản, bỏ qua ${res.skipped.length}`,
      );
    },
    onError: (e) => showToast(e.message),
  });

  const resetPwMut = trpc.classroom.resetStudentPassword.useMutation({
    onSuccess: () => {
      setResetTarget(null);
      setResetPwVal("");
      showToast(en ? "Password updated" : "Đã cập nhật mật khẩu tạm");
    },
    onError: (e) => showToast(e.message),
  });

  const enrollMut = trpc.classroom.enrollStudentById.useMutation({
    onSuccess: () => {
      utils.classroom.listMyStudents.invalidate();
      utils.classroom.teacherDashboardStats.invalidate();
      setEnrollTargetId(null);
      setEnrollClassId("");
      showToast(en ? "Student enrolled" : "Đã ghi danh sinh viên vào lớp");
    },
    onError: (e) => showToast(e.message),
  });

  function generateTempPw() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let pw = "SV";
    for (let i = 0; i < 6; i++) {
      pw += chars[Math.floor(Math.random() * chars.length)];
    }
    return pw;
  }

  async function copyText(text: string, msg: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(msg);
    } catch {
      showToast(en ? "Copy failed" : "Không thể sao chép");
    }
  }

  function handleBatchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lines = batchText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: { name: string; email: string; password: string }[] = [];
    for (const line of lines) {
      const parts = line.split(/[,\t;]+/).map((p) => p.trim());
      if (parts.length < 2) continue;
      const [name, email, pw] = parts;
      if (!email?.includes("@")) continue;
      parsed.push({
        name: name || email.split("@")[0] || "Sinh viên",
        email,
        password: pw && pw.length >= 6 ? pw : generateTempPw(),
      });
    }
    if (parsed.length === 0) {
      showToast(
        en
          ? "No valid rows found (use: Full Name, email, password)"
          : "Không tìm thấy dòng hợp lệ (định dạng: Họ tên, email, mật khẩu)",
      );
      return;
    }
    batchMut.mutate({
      notebookId: batchClassId || undefined,
      students: parsed,
    });
  }

  const classes = (listQ.data ?? []).filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      (c.description ?? "").toLowerCase().includes(q) ||
      (c.joinCode ?? "").toLowerCase().includes(q)
    );
  });

  const students = (studentsQ.data ?? []).filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
    );
  });

  const kpis = statsQ.data?.stats ?? {
    classCount: classes.length,
    studentCount: 0,
    examCount: 0,
    attemptCount: 0,
  };
  const perClass = statsQ.data?.perClass ?? {};

  return (
    <main className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-10 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-fg-accent mb-1">
            {en ? "TEACHER WORKSPACE" : "CỔNG QUẢN LÝ GIÁO VIÊN"}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-fg">
            {en
              ? `Welcome, ${auth.user?.name || "Teacher"}`
              : `Xin chào, ${auth.user?.name || "Giáo viên"}`}
          </h1>
          <p className="text-sm text-fg-muted mt-1">
            {en
              ? "Manage courses, generate AI learning materials, invite students and grade exams."
              : "Quản lý lớp học, biên soạn học liệu AI, cấp tài khoản sinh viên và chấm điểm tập trung."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStudentPassword(generateTempPw());
              setCreateStudentOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl border border-border-subtle bg-surface hover:bg-elevated text-xs sm:text-sm font-semibold text-fg flex items-center gap-1.5 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px] text-emerald-600 dark:text-emerald-400">
              person_add
            </span>
            {en ? "New Student" : "Cấp TK Sinh viên"}
          </button>
          <button
            type="button"
            onClick={() => setCreateClassOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-fg-on-accent text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            {en ? "Create Class" : "Tạo lớp học mới"}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: en ? "Active Classes" : "Tổng số lớp học",
            value: kpis.classCount,
            icon: "menu_book",
            color: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10",
          },
          {
            label: en ? "Enrolled Students" : "Sinh viên tham gia",
            value: kpis.studentCount,
            icon: "groups",
            color: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
          },
          {
            label: en ? "Created Exams" : "Đề kiểm tra",
            value: kpis.examCount,
            icon: "quiz",
            color: "text-amber-600 dark:text-amber-400 bg-amber-500/10",
          },
          {
            label: en ? "Submissions" : "Bài đã nộp",
            value: kpis.attemptCount,
            icon: "grading",
            color: "text-rose-600 dark:text-rose-400 bg-rose-500/10",
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-border-subtle bg-surface p-4 flex items-center gap-3.5"
          >
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}
            >
              <span className="material-symbols-outlined text-[22px]">
                {card.icon}
              </span>
            </div>
            <div>
              <p className="text-2xl font-bold text-fg leading-none">
                {card.value.toLocaleString(formatLocaleTag(locale))}
              </p>
              <p className="text-xs text-fg-muted mt-1">{card.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-subtle pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("classes")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              tab === "classes"
                ? "bg-accent text-fg-on-accent"
                : "bg-surface border border-border-subtle text-fg-secondary hover:bg-elevated"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">
              dashboard
            </span>
            {en ? "My Classes" : "Lớp học của tôi"}
          </button>
          <button
            type="button"
            onClick={() => setTab("students")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              tab === "students"
                ? "bg-accent text-fg-on-accent"
                : "bg-surface border border-border-subtle text-fg-secondary hover:bg-elevated"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">
              manage_accounts
            </span>
            {en ? "Student Accounts" : "Quản lý Sinh viên"}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {tab === "students" && (
            <button
              type="button"
              onClick={() => {
                setBatchResult(null);
                setBatchOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl border border-border-subtle bg-surface hover:bg-elevated text-xs font-semibold flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">
                upload_file
              </span>
              {en ? "Batch Import" : "Nhập hàng loạt"}
            </button>
          )}
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              tab === "classes"
                ? en
                  ? "Search classes or join code..."
                  : "Tìm lớp học hoặc mã lớp..."
                : en
                  ? "Search student name or email..."
                  : "Tìm tên hoặc email sinh viên..."
            }
            className="w-full sm:w-64 text-xs px-3.5 py-2 rounded-xl bg-surface border border-border-subtle text-fg"
          />
        </div>
      </div>

      {/* Tab 1: Classes */}
      {tab === "classes" && (
        <>
          {listQ.isPending ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {["sk1", "sk2", "sk3"].map((k) => (
                <div
                  key={k}
                  className="h-48 rounded-2xl bg-surface border border-border-subtle animate-pulse"
                />
              ))}
            </div>
          ) : classes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border-subtle bg-surface/50 p-12 text-center space-y-3">
              <span className="material-symbols-outlined text-4xl text-fg-muted">
                co_present
              </span>
              <h2 className="text-base font-semibold text-fg">
                {en ? "No classes yet" : "Chưa có lớp học nào"}
              </h2>
              <p className="text-xs text-fg-muted max-w-md mx-auto">
                {en
                  ? "Create your first class to upload course materials, generate Bloom questions, slides, and invite students."
                  : "Tạo lớp học đầu tiên để tải giáo trình, sinh câu hỏi Bloom, tạo slide và mời sinh viên tham gia."}
              </p>
              <button
                type="button"
                onClick={() => setCreateClassOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-fg-on-accent text-xs font-semibold"
              >
                <span className="material-symbols-outlined text-[16px]">
                  add
                </span>
                {en ? "Create Class" : "Tạo lớp học mới"}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {classes.map((c) => {
                const counts = perClass[c.id] ?? {
                  studentCount: 0,
                  sourceCount: 0,
                  examCount: 0,
                };
                const joinUrl =
                  c.joinCode && origin
                    ? `${origin}/student/join?code=${encodeURIComponent(c.joinCode)}`
                    : c.joinCode
                      ? `/student/join?code=${encodeURIComponent(c.joinCode)}`
                      : "";
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-border-subtle bg-surface p-5 flex flex-col justify-between gap-4 hover:border-accent/40 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/teacher/classes/${c.id}`}
                          className="text-base font-bold text-fg hover:text-fg-accent transition-colors line-clamp-2"
                        >
                          {c.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              confirm(
                                en
                                  ? `Delete class "${c.title}"?`
                                  : `Xoá lớp học "${c.title}"? Mọi tài liệu và bài thi sẽ bị xoá.`,
                              )
                            ) {
                              deleteClassMut.mutate({ id: c.id });
                            }
                          }}
                          className="p-1 rounded-lg text-fg-muted hover:text-red-500 hover:bg-danger/10 shrink-0"
                          title={en ? "Delete class" : "Xoá lớp học"}
                        >
                          <span className="material-symbols-outlined text-[17px]">
                            delete
                          </span>
                        </button>
                      </div>
                      {c.description && (
                        <p className="text-xs text-fg-muted line-clamp-2">
                          {c.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-fg-muted pt-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-elevated">
                          <span className="material-symbols-outlined text-[13px]">
                            description
                          </span>
                          {counts.sourceCount} {en ? "sources" : "tài liệu"}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-elevated">
                          <span className="material-symbols-outlined text-[13px]">
                            groups
                          </span>
                          {counts.studentCount} {en ? "students" : "SV"}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-elevated">
                          <span className="material-symbols-outlined text-[13px]">
                            quiz
                          </span>
                          {counts.examCount} {en ? "exams" : "đề thi"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-border-subtle">
                      {c.joinCode && (
                        <div className="flex items-center justify-between gap-2 text-xs bg-elevated rounded-xl px-3 py-2">
                          <span className="text-fg-muted">
                            {en ? "Code:" : "Mã lớp:"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                c.joinCode!,
                                en
                                  ? `Copied code ${c.joinCode}`
                                  : `Đã sao chép mã lớp ${c.joinCode}`,
                              )
                            }
                            className="font-mono font-bold tracking-wider text-fg hover:text-fg-accent flex items-center gap-1"
                          >
                            {c.joinCode}
                            <span className="material-symbols-outlined text-[14px]">
                              content_copy
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                joinUrl,
                                en
                                  ? "Invite link copied"
                                  : "Đã sao chép link mời lớp",
                              )
                            }
                            className="text-fg-accent hover:underline font-medium flex items-center gap-0.5"
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              link
                            </span>
                            {en ? "Invite" : "Link mời"}
                          </button>
                        </div>
                      )}
                      <Link
                        href={`/teacher/classes/${c.id}`}
                        className="w-full py-2.5 rounded-xl bg-accent-soft hover:bg-accent text-fg-accent hover:text-fg-on-accent text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <span>
                          {en ? "Open Teaching Workspace" : "Vào giảng dạy"}
                        </span>
                        <span className="material-symbols-outlined text-[16px]">
                          arrow_forward
                        </span>
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Tab 2: Student Accounts */}
      {tab === "students" && (
        <div className="bg-surface border border-border-subtle rounded-2xl overflow-hidden">
          {studentsQ.isPending ? (
            <div className="p-8 text-center text-sm text-fg-muted">
              {en
                ? "Loading student accounts..."
                : "Đang tải danh sách sinh viên..."}
            </div>
          ) : students.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <span className="material-symbols-outlined text-4xl text-fg-muted">
                badge
              </span>
              <p className="text-sm font-medium text-fg-secondary">
                {en
                  ? "No student accounts created yet"
                  : "Chưa có tài khoản sinh viên nào được cấp"}
              </p>
              <p className="text-xs text-fg-muted">
                {en
                  ? "Create student accounts individually or batch import a roster."
                  : "Cấp tài khoản lẻ hoặc nhập hàng loạt danh sách sinh viên từ file CSV."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-elevated/70 border-b border-border-subtle text-[11px] uppercase tracking-wider text-fg-muted">
                  <tr>
                    <th className="px-4 py-3">{en ? "Name" : "Họ tên"}</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">
                      {en ? "Enrolled Classes" : "Lớp đang học"}
                    </th>
                    <th className="px-4 py-3">
                      {en ? "Status" : "Trạng thái"}
                    </th>
                    <th className="px-4 py-3 text-right">
                      {en ? "Actions" : "Thao tác"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {students.map((st) => (
                    <tr key={st.id} className="hover:bg-elevated/40">
                      <td className="px-4 py-3 font-medium text-fg">
                        {st.name}
                      </td>
                      <td className="px-4 py-3 font-mono text-fg-muted">
                        {st.email}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {st.classes.length === 0 ? (
                            <span className="text-fg-muted">—</span>
                          ) : (
                            st.classes.map((cl) => (
                              <Link
                                key={cl.notebookId}
                                href={`/teacher/classes/${cl.notebookId}`}
                                className="px-2 py-0.5 rounded-full bg-accent-soft text-fg-accent text-[10px] font-semibold hover:underline"
                              >
                                {cl.title}
                              </Link>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {st.mustChangePassword ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                            {en ? "Temp password" : "MK tạm"}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                            {en ? "Active" : "Đã kích hoạt"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEnrollTargetId(st.id);
                              setEnrollClassId((listQ.data ?? [])[0]?.id ?? "");
                            }}
                            className="px-2.5 py-1 rounded-lg border border-border-subtle hover:bg-elevated text-[11px]"
                          >
                            {en ? "Assign Class" : "Ghi danh lớp"}
                          </button>
                          {st.canResetPassword && (
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget({ id: st.id, name: st.name });
                                setResetPwVal(generateTempPw());
                              }}
                              className="px-2.5 py-1 rounded-lg border border-border-subtle hover:bg-elevated text-[11px]"
                            >
                              {en ? "Reset PW" : "Đổi MK tạm"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create Class Modal */}
      {createClassOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label={en ? "Close" : "Đóng"}
            className="absolute inset-0 bg-canvas/60 backdrop-blur-sm"
            onClick={() => setCreateClassOpen(false)}
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createClassMut.mutate({
                title: classTitle.trim() || "Lớp học mới",
                description: classDesc.trim() || undefined,
              });
            }}
            className="relative w-full max-w-md rounded-2xl bg-surface border border-border-subtle shadow-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-fg">
              {en ? "Create New Class" : "Tạo lớp học mới"}
            </h2>
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                {en ? "Class Title" : "Tên lớp học / Môn học"}
              </label>
              <input
                type="text"
                required
                value={classTitle}
                onChange={(e) => setClassTitle(e.target.value)}
                placeholder={
                  en
                    ? "e.g. Database Systems 101"
                    : "VD: Hệ quản trị CSDL — K22"
                }
                className="w-full text-sm px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                {en ? "Description (optional)" : "Mô tả ngắn (tuỳ chọn)"}
              </label>
              <textarea
                rows={3}
                value={classDesc}
                onChange={(e) => setClassDesc(e.target.value)}
                placeholder={
                  en ? "Syllabus overview..." : "Mục tiêu môn học, học kỳ..."
                }
                className="w-full text-sm px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg resize-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateClassOpen(false)}
                className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold"
              >
                {en ? "Cancel" : "Huỷ"}
              </button>
              <button
                type="submit"
                disabled={createClassMut.isPending}
                className="px-4 py-2 rounded-xl bg-accent text-fg-on-accent text-xs font-semibold disabled:opacity-50"
              >
                {createClassMut.isPending
                  ? en
                    ? "Creating..."
                    : "Đang tạo..."
                  : en
                    ? "Create Class"
                    : "Tạo lớp"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Single Student Modal */}
      {createStudentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label={en ? "Close" : "Đóng"}
            className="absolute inset-0 bg-canvas/60 backdrop-blur-sm"
            onClick={() => setCreateStudentOpen(false)}
          />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createStudentMut.mutate({
                name: studentName.trim(),
                email: studentEmail.trim(),
                password: studentPassword,
                notebookId: studentClassId || undefined,
              });
            }}
            className="relative w-full max-w-md rounded-2xl bg-surface border border-border-subtle shadow-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-fg">
              {en ? "Create Student Account" : "Cấp tài khoản sinh viên mới"}
            </h2>
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                {en ? "Student Full Name" : "Họ và tên sinh viên"}
              </label>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Nguyễn Văn A"
                className="w-full text-sm px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                placeholder="sinhvien@ictu.edu.vn"
                className="w-full text-sm px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                {en ? "Temporary Password" : "Mật khẩu tạm thời"}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  minLength={6}
                  value={studentPassword}
                  onChange={(e) => setStudentPassword(e.target.value)}
                  className="flex-1 text-sm font-mono px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
                />
                <button
                  type="button"
                  onClick={() => setStudentPassword(generateTempPw())}
                  className="px-3 rounded-xl border border-border-subtle bg-elevated text-xs font-semibold"
                >
                  {en ? "Random" : "Ngẫu nhiên"}
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                {en
                  ? "Enroll in Class (optional)"
                  : "Ghi danh sẵn vào lớp (tuỳ chọn)"}
              </label>
              <select
                value={studentClassId}
                onChange={(e) => setStudentClassId(e.target.value)}
                className="w-full text-sm px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
              >
                <option value="">
                  {en ? "-- Do not enroll yet --" : "-- Chưa ghi danh ngay --"}
                </option>
                {(listQ.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateStudentOpen(false)}
                className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold"
              >
                {en ? "Cancel" : "Huỷ"}
              </button>
              <button
                type="submit"
                disabled={createStudentMut.isPending}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {createStudentMut.isPending
                  ? en
                    ? "Creating..."
                    : "Đang tạo..."
                  : en
                    ? "Create Account"
                    : "Tạo tài khoản"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Batch Import Modal */}
      {batchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label={en ? "Close" : "Đóng"}
            className="absolute inset-0 bg-canvas/60 backdrop-blur-sm"
            onClick={() => setBatchOpen(false)}
          />
          <form
            onSubmit={handleBatchSubmit}
            className="relative w-full max-w-lg rounded-2xl bg-surface border border-border-subtle shadow-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-fg">
              {en
                ? "Batch Create Student Accounts"
                : "Nhập danh sách sinh viên hàng loạt"}
            </h2>
            <p className="text-xs text-fg-muted">
              {en
                ? "One student per line: Full Name, email@domain.com, password (password optional — auto-generated if omitted)."
                : "Mỗi dòng 1 sinh viên theo định dạng: Họ tên, email, mật khẩu (nếu bỏ trống mật khẩu sẽ tự tạo)."}
            </p>
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                {en
                  ? "Assign to Class (optional)"
                  : "Ghi danh vào lớp (tuỳ chọn)"}
              </label>
              <select
                value={batchClassId}
                onChange={(e) => setBatchClassId(e.target.value)}
                className="w-full text-xs px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
              >
                <option value="">
                  {en ? "-- No class selected --" : "-- Không ghi danh ngay --"}
                </option>
                {(listQ.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={7}
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
              placeholder={
                "Nguyễn Văn A, sva@ictu.edu.vn, MatKhau123\nTrần Thị B, svb@ictu.edu.vn, MatKhau456"
              }
              className="w-full text-xs font-mono px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
            />
            {batchResult && (
              <div className="rounded-xl border border-border-subtle bg-elevated p-3 text-xs space-y-1 max-h-36 overflow-y-auto">
                <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {en
                    ? `Created: ${batchResult.created.length}`
                    : `Đã tạo thành công: ${batchResult.created.length}`}
                </p>
                {batchResult.skipped.length > 0 && (
                  <div className="text-amber-600 dark:text-amber-400">
                    {en
                      ? `Skipped (${batchResult.skipped.length}): `
                      : `Bỏ qua (${batchResult.skipped.length}): `}
                    {batchResult.skipped.map((s) => s.email).join(", ")}
                  </div>
                )}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBatchOpen(false)}
                className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-semibold"
              >
                {en ? "Close" : "Đóng"}
              </button>
              <button
                type="submit"
                disabled={batchMut.isPending}
                className="px-4 py-2 rounded-xl bg-accent text-fg-on-accent text-xs font-semibold disabled:opacity-50"
              >
                {batchMut.isPending
                  ? en
                    ? "Importing..."
                    : "Đang xử lý..."
                  : en
                    ? "Import Students"
                    : "Tạo hàng loạt"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Enroll existing student modal */}
      {enrollTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label={en ? "Close" : "Đóng"}
            className="absolute inset-0 bg-canvas/60 backdrop-blur-sm"
            onClick={() => setEnrollTargetId(null)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-surface border border-border-subtle shadow-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-fg">
              {en ? "Assign Student to Class" : "Ghi danh sinh viên vào lớp"}
            </h3>
            <select
              value={enrollClassId}
              onChange={(e) => setEnrollClassId(e.target.value)}
              className="w-full text-sm px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
            >
              {(listQ.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEnrollTargetId(null)}
                className="px-3 py-2 rounded-xl border border-border-subtle text-xs"
              >
                {en ? "Cancel" : "Huỷ"}
              </button>
              <button
                type="button"
                disabled={!enrollClassId || enrollMut.isPending}
                onClick={() =>
                  enrollMut.mutate({
                    notebookId: enrollClassId,
                    studentId: enrollTargetId,
                  })
                }
                className="px-4 py-2 rounded-xl bg-accent text-fg-on-accent text-xs font-semibold disabled:opacity-50"
              >
                {en ? "Enroll" : "Ghi danh"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset PW modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label={en ? "Close" : "Đóng"}
            className="absolute inset-0 bg-canvas/60 backdrop-blur-sm"
            onClick={() => setResetTarget(null)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-surface border border-border-subtle shadow-2xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-fg">
                {en
                  ? `Reset Password: ${resetTarget.name}`
                  : `Đặt lại mật khẩu: ${resetTarget.name}`}
              </h3>
              <p className="text-xs text-fg-muted mt-0.5">
                {en ? "Minimum 6 characters" : "Tối thiểu 6 ký tự"}
              </p>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                minLength={6}
                value={resetPwVal}
                onChange={(e) => setResetPwVal(e.target.value)}
                placeholder="Nhập mật khẩu..."
                className="flex-1 text-sm font-mono px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
              />
              <button
                type="button"
                onClick={() => setResetPwVal(generateTempPw())}
                className="px-3 rounded-xl border border-border-subtle bg-elevated text-xs font-semibold shrink-0"
                title={en ? "Random" : "Tạo ngẫu nhiên"}
              >
                {en ? "Random" : "Ngẫu nhiên"}
              </button>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-3 py-2 rounded-xl border border-border-subtle text-xs"
              >
                {en ? "Cancel" : "Huỷ"}
              </button>
              <button
                type="button"
                disabled={resetPwVal.length < 6 || resetPwMut.isPending}
                onClick={() =>
                  resetPwMut.mutate({
                    studentId: resetTarget.id,
                    newPassword: resetPwVal,
                  })
                }
                className="px-4 py-2 rounded-xl bg-accent text-fg-on-accent text-xs font-semibold disabled:opacity-50"
              >
                {resetPwMut.isPending
                  ? en
                    ? "Saving..."
                    : "Đang lưu..."
                  : en
                    ? "Save Password"
                    : "Lưu mật khẩu"}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast />
    </main>
  );
}
