"use client";

import {
  HARD_CASE_REASON_LABELS_EN,
  HARD_CASE_REASON_LABELS_VI,
  type HardCaseReason,
  QUESTION_CATEGORY_LABELS_EN,
  QUESTION_CATEGORY_LABELS_VI,
  type QuestionCategory,
  SCORE_BAND_LABELS_EN,
  SCORE_BAND_LABELS_VI,
  type ScoreBand,
} from "@notebooklm/core/rubric-grading";
import { useState } from "react";
import { formatLocaleTag, useLocale } from "../../contexts";
import { trpc } from "../../trpc/client";
import { showToast } from "../../components/notebook/Toast";

type Props = {
  notebookId: string;
};

type SubTab = "roster" | "gradebook";

type GradeBreakdownItem = {
  questionId: string;
  type?: string;
  score: number;
  maxScore: number;
  feedback?: string;
  questionCategory?: string;
  scoreBand?: string;
  rubricSource?: string;
  confidence?: string;
  isHardCase?: boolean;
  hardCaseReasons?: string[];
  needsTeacherReview?: boolean;
};

export function ClassRosterGradebookTab({ notebookId }: Props) {
  const { locale } = useLocale();
  const en = locale === "en";
  const utils = trpc.useUtils();
  const [subTab, setSubTab] = useState<SubTab>("roster");
  const [selectedExistingStudentId, setSelectedExistingStudentId] =
    useState("");
  const [showCreateStudent, setShowCreateStudent] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetTarget, setResetTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [selectedAttempt, setSelectedAttempt] = useState<{
    studentName: string;
    examTitle: string;
    score: number;
    maxScore: number;
    percent: number;
    submittedAt: Date | string;
    breakdown: GradeBreakdownItem[];
  } | null>(null);

  const membersQ = trpc.classroom.listClassMembers.useQuery({ notebookId });
  const myStudentsQ = trpc.classroom.listMyStudents.useQuery();
  const gradebookQ = trpc.classroom.classGradebook.useQuery(
    { notebookId },
    { enabled: subTab === "gradebook" },
  );
  const videoProgressQ = trpc.studio.classVideoProgress.useQuery(
    { notebookId },
    { enabled: subTab === "gradebook" },
  );

  const createStudentMut = trpc.classroom.createStudentAccount.useMutation({
    onSuccess: () => {
      utils.classroom.listClassMembers.invalidate({ notebookId });
      utils.classroom.listMyStudents.invalidate();
      utils.classroom.teacherDashboardStats.invalidate();
      setShowCreateStudent(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      showToast(
        en
          ? "Student account created and enrolled in class"
          : "Đã tạo tài khoản và ghi danh sinh viên vào lớp",
      );
    },
    onError: (e) => showToast(e.message),
  });

  const enrollMut = trpc.classroom.enrollStudentById.useMutation({
    onSuccess: () => {
      utils.classroom.listClassMembers.invalidate({ notebookId });
      utils.classroom.listMyStudents.invalidate();
      utils.classroom.teacherDashboardStats.invalidate();
      setSelectedExistingStudentId("");
      showToast(en ? "Student enrolled in class" : "Đã thêm sinh viên vào lớp");
    },
    onError: (e) => showToast(e.message),
  });

  const removeMut = trpc.classroom.removeClassMember.useMutation({
    onSuccess: () => {
      utils.classroom.listClassMembers.invalidate({ notebookId });
      utils.classroom.teacherDashboardStats.invalidate();
      showToast(
        en ? "Student removed from class" : "Đã xoá sinh viên khỏi lớp",
      );
    },
    onError: (e) => showToast(e.message),
  });

  const resetPwMut = trpc.classroom.resetStudentPassword.useMutation({
    onSuccess: () => {
      setResetTarget(null);
      setResetPasswordVal("");
      showToast(
        en
          ? "Temporary password updated"
          : "Đã đặt lại mật khẩu tạm thời cho sinh viên",
      );
    },
    onError: (e) => showToast(e.message),
  });

  const members = membersQ.data ?? [];
  const enrolledIds = new Set(members.map((m) => m.studentId));
  const availableStudents = (myStudentsQ.data ?? []).filter(
    (s) => !enrolledIds.has(s.id),
  );

  function generateTempPassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let pw = "SV";
    for (let i = 0; i < 6; i++) {
      pw += chars[Math.floor(Math.random() * chars.length)];
    }
    return pw;
  }

  function handleExportGradebookCsv() {
    const gb = gradebookQ.data;
    if (!gb || gb.students.length === 0) {
      showToast(en ? "No data to export" : "Chưa có dữ liệu để xuất");
      return;
    }
    const csvCell = (value: string) => {
      const text =
        value !== "-" && /^[\s\uFEFF]*[=+@-]/.test(value) ? `'${value}` : value;
      return `"${text.replace(/"/g, '""')}"`;
    };
    const headers = [
      en ? "Student Name" : "Họ và tên",
      "Email",
      ...gb.exams.map((e) => e.title),
      en ? "Average (%)" : "Điểm TB (%)",
    ];
    const rows = gb.students.map((st) => {
      const scores = gb.exams.map((ex) => {
        const best = gb.attempts
          .filter((a) => a.userId === st.studentId && a.examId === ex.id)
          .sort((a, b) => b.percent - a.percent)[0];
        return best ? `${best.score}/${best.maxScore} (${best.percent}%)` : "-";
      });
      const studentAttempts = gb.attempts.filter(
        (a) => a.userId === st.studentId,
      );
      const avg =
        studentAttempts.length > 0
          ? `${Math.round(studentAttempts.reduce((s, a) => s + a.percent, 0) / studentAttempts.length)}%`
          : "-";
      return [st.name || "", st.email, ...scores, avg].map(csvCell).join(",");
    });
    const csv = `\uFEFF${[headers.map(csvCell).join(","), ...rows].join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bang_diem_${notebookId.slice(0, 8)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast(en ? "Exported gradebook CSV" : "Đã xuất bảng điểm CSV");
  }

  const joinedViaLabel = (via: string) => {
    if (via === "teacher_created") return en ? "Teacher created" : "GV cấp TK";
    if (via === "invite_link") return en ? "Invite link" : "Link mời";
    if (via === "teacher_enrolled") return en ? "Teacher added" : "GV thêm";
    return en ? "Join code" : "Mã lớp";
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-border-subtle rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab("roster")}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                subTab === "roster"
                  ? "bg-accent text-fg-on-accent"
                  : "bg-elevated text-fg-secondary hover:bg-accent-soft"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">
                groups
              </span>
              {en
                ? `Students (${members.length})`
                : `Danh sách sinh viên (${members.length})`}
            </button>
            <button
              type="button"
              onClick={() => setSubTab("gradebook")}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                subTab === "gradebook"
                  ? "bg-accent text-fg-on-accent"
                  : "bg-elevated text-fg-secondary hover:bg-accent-soft"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">
                grading
              </span>
              {en ? "Gradebook" : "Bảng điểm"}
            </button>
          </div>

          {subTab === "roster" ? (
            <div className="flex flex-wrap items-center gap-2">
              {availableStudents.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    value={selectedExistingStudentId}
                    onChange={(e) =>
                      setSelectedExistingStudentId(e.target.value)
                    }
                    aria-label={
                      en ? "Select existing student" : "Chọn sinh viên có sẵn"
                    }
                    className="text-xs px-3 py-2 rounded-xl bg-elevated border border-border-subtle text-fg"
                  >
                    <option value="">
                      {en
                        ? "-- Add existing student --"
                        : "-- Thêm sinh viên có sẵn --"}
                    </option>
                    {availableStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.email})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedExistingStudentId || enrollMut.isPending}
                    onClick={() =>
                      enrollMut.mutate({
                        notebookId,
                        studentId: selectedExistingStudentId,
                      })
                    }
                    className="px-3 py-2 rounded-xl border border-border-subtle bg-elevated hover:bg-accent-soft text-xs font-semibold disabled:opacity-50"
                  >
                    {en ? "Enroll" : "Ghi danh"}
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setNewPassword(generateTempPassword());
                  setShowCreateStudent((v) => !v);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">
                  person_add
                </span>
                {en ? "Create & Enroll Student" : "Tạo tài khoản SV"}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleExportGradebookCsv}
              className="px-4 py-2 rounded-xl border border-border-subtle bg-elevated hover:bg-accent-soft text-xs font-semibold flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">
                download
              </span>
              {en ? "Export CSV" : "Xuất bảng điểm CSV"}
            </button>
          )}
        </div>

        {/* Inline create student form */}
        {subTab === "roster" && showCreateStudent && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createStudentMut.mutate({
                name: newName,
                email: newEmail,
                password: newPassword,
                notebookId,
              });
            }}
            className="bg-surface border border-emerald-500/40 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                {en ? "Full name" : "Họ và tên"}
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nguyễn Văn A"
                className="w-full text-xs px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                Email
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="sv001@school.edu.vn"
                className="w-full text-xs px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-fg-muted block mb-1">
                {en ? "Temporary password" : "Mật khẩu tạm"}
              </label>
              <div className="flex gap-1">
                <input
                  type="text"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="flex-1 text-xs font-mono px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
                />
                <button
                  type="button"
                  onClick={() => setNewPassword(generateTempPassword())}
                  title={en ? "Generate" : "Tạo ngẫu nhiên"}
                  className="px-2.5 rounded-xl border border-border-subtle bg-elevated text-fg-muted hover:text-fg"
                >
                  <span className="material-symbols-outlined text-[15px]">
                    casino
                  </span>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={createStudentMut.isPending}
                className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {createStudentMut.isPending
                  ? en
                    ? "Creating..."
                    : "Đang tạo..."
                  : en
                    ? "Create & Enroll"
                    : "Tạo & Ghi danh"}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateStudent(false)}
                className="px-3 py-2.5 rounded-xl border border-border-subtle text-xs text-fg-muted"
              >
                {en ? "Cancel" : "Huỷ"}
              </button>
            </div>
          </form>
        )}

        {/* Roster table */}
        {subTab === "roster" && (
          <div className="bg-surface border border-border-subtle rounded-2xl overflow-hidden">
            {membersQ.isPending ? (
              <div className="p-8 text-center text-sm text-fg-muted">
                {en ? "Loading students..." : "Đang tải danh sách sinh viên..."}
              </div>
            ) : members.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <span className="material-symbols-outlined text-4xl text-fg-muted">
                  school
                </span>
                <p className="text-sm font-medium text-fg-secondary">
                  {en
                    ? "No students enrolled in this class yet"
                    : "Chưa có sinh viên nào trong lớp"}
                </p>
                <p className="text-xs text-fg-muted">
                  {en
                    ? "Share the join code / invite link or create student accounts directly above."
                    : "Chia sẻ mã lớp / link mời hoặc tạo tài khoản sinh viên ngay phía trên."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-elevated/70 border-b border-border-subtle text-[11px] uppercase tracking-wider text-fg-muted">
                    <tr>
                      <th className="px-4 py-3">
                        {en ? "Student" : "Sinh viên"}
                      </th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">
                        {en ? "Source" : "Hình thức"}
                      </th>
                      <th className="px-4 py-3">
                        {en ? "Joined" : "Ngày tham gia"}
                      </th>
                      <th className="px-4 py-3 text-center">
                        {en ? "Exams taken" : "Bài đã làm"}
                      </th>
                      <th className="px-4 py-3 text-center">
                        {en ? "Avg score" : "Điểm TB"}
                      </th>
                      <th className="px-4 py-3 text-right">
                        {en ? "Actions" : "Thao tác"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {members.map((m) => (
                      <tr key={m.enrollmentId} className="hover:bg-elevated/40">
                        <td className="px-4 py-3 font-medium text-fg">
                          {m.name}
                        </td>
                        <td className="px-4 py-3 text-fg-muted font-mono">
                          {m.email}
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full bg-accent-soft text-fg-accent text-[10px] font-semibold">
                            {joinedViaLabel(m.joinedVia)}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3 text-fg-muted"
                          suppressHydrationWarning
                        >
                          {new Date(m.joinedAt).toLocaleDateString(
                            formatLocaleTag(locale),
                          )}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold">
                          {m.attemptCount}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {m.avgPercent !== null ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                              {m.avgPercent}%
                            </span>
                          ) : (
                            <span className="text-fg-muted">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {m.canResetPassword && (
                              <button
                                type="button"
                                onClick={() => {
                                  setResetTarget({
                                    id: m.studentId,
                                    name: m.name,
                                  });
                                  setResetPasswordVal(generateTempPassword());
                                }}
                                className="px-2 py-1 rounded-lg border border-border-subtle hover:bg-elevated text-[11px] text-fg-secondary"
                                title={
                                  en ? "Reset password" : "Đặt lại mật khẩu tạm"
                                }
                              >
                                {en ? "Reset PW" : "Đổi MK"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  confirm(
                                    en
                                      ? `Remove ${m.name} from this class?`
                                      : `Xoá sinh viên ${m.name} khỏi lớp này?`,
                                  )
                                ) {
                                  removeMut.mutate({
                                    notebookId,
                                    studentId: m.studentId,
                                  });
                                }
                              }}
                              className="p-1.5 rounded-lg text-fg-muted hover:text-red-500 hover:bg-danger/10"
                              title={en ? "Remove from class" : "Xoá khỏi lớp"}
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                person_remove
                              </span>
                            </button>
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

        {/* Gradebook Matrix */}
        {subTab === "gradebook" && (
          <section className="mx-4 mb-4 rounded-xl border border-border-subtle p-4 text-sm text-fg">
            <h3 className="mb-2 font-semibold">{en ? "Video watch progress" : "Tiến độ xem video"}</h3>
            {videoProgressQ.isPending ? (en ? "Loading…" : "Đang tải…")
              : videoProgressQ.isError ? (en ? "Could not load progress." : "Không tải được tiến độ.")
              : videoProgressQ.data?.length ? (
                <ul className="space-y-2">
                  {videoProgressQ.data.map((item) => (
                    <li key={`${item.studentId}-${item.videoId}`} className="break-words">
                      {item.studentName} · {item.title} · {item.percent}%
                      {item.status === "completed" && (en ? " · Completed" : " · Đã hoàn thành")}
                    </li>
                  ))}
                </ul>
              ) : (en ? "No viewing activity recorded." : "Chưa ghi nhận lượt xem.")}
          </section>
        )}
        {subTab === "gradebook" && (
          <div className="bg-surface border border-border-subtle rounded-2xl overflow-hidden">
            {gradebookQ.isPending ? (
              <div className="p-8 text-center text-sm text-fg-muted">
                {en ? "Loading gradebook..." : "Đang tải bảng điểm..."}
              </div>
            ) : !gradebookQ.data ||
              gradebookQ.data.students.length === 0 ||
              gradebookQ.data.exams.length === 0 ? (
              <div className="p-10 text-center text-sm text-fg-muted">
                {en
                  ? "No exams or enrolled students yet to build the gradebook."
                  : "Cần có ít nhất 1 đề kiểm tra và 1 sinh viên trong lớp để hiển thị bảng điểm."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-elevated/70 border-b border-border-subtle text-[11px] uppercase tracking-wider text-fg-muted">
                    <tr>
                      <th className="px-4 py-3">
                        {en ? "Student" : "Sinh viên"}
                      </th>
                      {gradebookQ.data.exams.map((ex) => (
                        <th key={ex.id} className="px-4 py-3 text-center">
                          <div
                            className="truncate max-w-[140px]"
                            title={ex.title}
                          >
                            {ex.title}
                          </div>
                        </th>
                      ))}
                      <th className="px-4 py-3 text-center">
                        {en ? "Average" : "Trung bình"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {gradebookQ.data.students.map((st) => {
                      const stAttempts = gradebookQ.data!.attempts.filter(
                        (a) => a.userId === st.studentId,
                      );
                      const avg =
                        stAttempts.length > 0
                          ? Math.round(
                              stAttempts.reduce((s, a) => s + a.percent, 0) /
                                stAttempts.length,
                            )
                          : null;
                      return (
                        <tr key={st.studentId} className="hover:bg-elevated/40">
                          <td className="px-4 py-3">
                            <p className="font-medium text-fg">{st.name}</p>
                            <p className="text-[11px] text-fg-muted font-mono">
                              {st.email}
                            </p>
                          </td>
                          {gradebookQ.data!.exams.map((ex) => {
                            const best = stAttempts
                              .filter((a) => a.examId === ex.id)
                              .sort((a, b) => b.percent - a.percent)[0];
                            const hasHardCase = best
                              ? (best.gradingDetails ?? []).some(
                                  (d) => d.needsTeacherReview === true,
                                )
                              : false;
                            return (
                              <td key={ex.id} className="px-4 py-3 text-center">
                                {best ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedAttempt({
                                        studentName: st.name,
                                        examTitle: ex.title,
                                        score: best.score,
                                        maxScore: best.maxScore,
                                        percent: best.percent,
                                        submittedAt: best.completedAt,
                                        breakdown: (
                                          best.gradingDetails ?? []
                                        ).map((d) => ({
                                          questionId: String(
                                            d.questionId ?? "",
                                          ),
                                          type:
                                            typeof d.type === "string"
                                              ? d.type
                                              : undefined,
                                          score: Number(d.score ?? 0),
                                          maxScore: Number(d.maxScore ?? 1),
                                          feedback:
                                            typeof d.feedback === "string"
                                              ? d.feedback
                                              : undefined,
                                          questionCategory:
                                            typeof d.questionCategory ===
                                            "string"
                                              ? d.questionCategory
                                              : undefined,
                                          scoreBand:
                                            typeof d.scoreBand === "string"
                                              ? d.scoreBand
                                              : undefined,
                                          rubricSource:
                                            typeof d.rubricSource === "string"
                                              ? d.rubricSource
                                              : undefined,
                                          confidence:
                                            typeof d.confidence === "string"
                                              ? d.confidence
                                              : undefined,
                                          isHardCase: d.isHardCase === true,
                                          hardCaseReasons: Array.isArray(
                                            d.hardCaseReasons,
                                          )
                                            ? d.hardCaseReasons.filter(
                                                (r): r is string =>
                                                  typeof r === "string",
                                              )
                                            : undefined,
                                          needsTeacherReview:
                                            d.needsTeacherReview === true,
                                        })),
                                      })
                                    }
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-semibold transition-colors"
                                  >
                                    <span>
                                      {best.score}/{best.maxScore} (
                                      {best.percent}%)
                                    </span>
                                    {hasHardCase && (
                                      <span
                                        className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-200 text-[10px] font-bold"
                                        title={
                                          en
                                            ? "Contains hard case(s) needing review"
                                            : "Có câu case khó cần rà soát"
                                        }
                                      >
                                        !
                                      </span>
                                    )}
                                  </button>
                                ) : (
                                  <span className="text-fg-muted">—</span>
                                )}
                              </td>
                            );
                          })}
                          <td className="px-4 py-3 text-center font-bold">
                            {avg !== null ? `${avg}%` : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reset student password modal */}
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
                  ? `Reset password: ${resetTarget.name}`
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
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                placeholder="Nhập mật khẩu..."
                className="flex-1 text-sm font-mono px-3 py-2.5 rounded-xl bg-elevated border border-border-subtle text-fg"
              />
              <button
                type="button"
                onClick={() => setResetPasswordVal(generateTempPassword())}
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
                disabled={resetPasswordVal.length < 6 || resetPwMut.isPending}
                onClick={() =>
                  resetPwMut.mutate({
                    studentId: resetTarget.id,
                    newPassword: resetPasswordVal,
                  })
                }
                className="px-4 py-2 rounded-xl bg-accent text-fg-on-accent text-xs font-semibold disabled:opacity-50"
              >
                {resetPwMut.isPending
                  ? en
                    ? "Saving..."
                    : "Đang lưu..."
                  : en
                    ? "Save password"
                    : "Lưu mật khẩu mới"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Attempt detail modal */}
      {selectedAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label={en ? "Close" : "Đóng"}
            className="absolute inset-0 bg-canvas/60 backdrop-blur-sm"
            onClick={() => setSelectedAttempt(null)}
          />
          <div className="relative w-full max-w-lg max-h-[80vh] flex flex-col rounded-2xl bg-surface border border-border-subtle shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-fg">
                  {selectedAttempt.studentName} — {selectedAttempt.examTitle}
                </h3>
                <p className="text-xs text-fg-muted">
                  {selectedAttempt.score}/{selectedAttempt.maxScore} (
                  {selectedAttempt.percent}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAttempt(null)}
                className="p-1 text-fg-muted hover:text-fg"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3">
              {selectedAttempt.breakdown.length === 0 ? (
                <p className="text-xs text-fg-muted">
                  {en
                    ? "No detailed AI breakdown available."
                    : "Không có chi tiết từng câu."}
                </p>
              ) : (
                selectedAttempt.breakdown.map((b, idx) => {
                  const category = b.questionCategory as
                    | QuestionCategory
                    | undefined;
                  const band = b.scoreBand as ScoreBand | undefined;
                  const reasons = (b.hardCaseReasons ?? []) as HardCaseReason[];
                  const bandClass =
                    band === "high"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : band === "medium"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-rose-500/15 text-rose-700 dark:text-rose-300";
                  return (
                    <div
                      key={b.questionId || idx}
                      className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                        b.needsTeacherReview
                          ? "border-amber-500/40 bg-amber-500/5"
                          : "border-border-subtle bg-elevated"
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>
                          {en ? `Question ${idx + 1}` : `Câu ${idx + 1}`}
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {b.score}/{b.maxScore}
                        </span>
                      </div>
                      {(category || band || b.needsTeacherReview) && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {category && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300">
                              {en
                                ? (QUESTION_CATEGORY_LABELS_EN[category] ??
                                  category)
                                : (QUESTION_CATEGORY_LABELS_VI[category] ??
                                  category)}
                            </span>
                          )}
                          {band && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${bandClass}`}
                            >
                              {en
                                ? `Band: ${SCORE_BAND_LABELS_EN[band] ?? band}`
                                : `Mức: ${SCORE_BAND_LABELS_VI[band] ?? band}`}
                            </span>
                          )}
                          {b.needsTeacherReview && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-800 dark:text-amber-200">
                              {en
                                ? "Hard case • Needs review"
                                : "Case khó • Cần GV rà soát"}
                            </span>
                          )}
                        </div>
                      )}
                      {b.needsTeacherReview && reasons.length > 0 && (
                        <p className="text-[11px] text-amber-800 dark:text-amber-200">
                          {reasons
                            .map((r) =>
                              en
                                ? (HARD_CASE_REASON_LABELS_EN[r] ?? r)
                                : (HARD_CASE_REASON_LABELS_VI[r] ?? r),
                            )
                            .join(" • ")}
                        </p>
                      )}
                      {b.feedback && (
                        <p className="text-fg-secondary">{b.feedback}</p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
