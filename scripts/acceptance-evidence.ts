import { execFileSync } from "node:child_process";
import { JSDOM } from "jsdom";

export type CaseStatus = "PASS" | "FAIL" | "NOT_RUN" | "BLOCKED" | "PENDING_REVIEW";

export function requireQaCredentials(env: Record<string, string | undefined>) {
  const names = ["QA_TEACHER_EMAIL", "QA_TEACHER_PASS", "QA_STUDENT_EMAIL", "QA_STUDENT_PASS"];
  const missing = names.filter((name) => !env[name]?.trim());
  if (missing.length) throw new Error(`BLOCKED: thiếu biến môi trường ${missing.join(", ")}. Không dùng tài khoản mặc định.`);
}

export function readLocalRevision() {
  try {
    const gitCommit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    const dirty = execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim().length > 0;
    return { gitCommit, gitStatus: dirty ? "dirty" : "clean" };
  } catch {
    return { gitCommit: "UNVERIFIED", gitStatus: "UNVERIFIED" };
  }
}

export function unwrapTrpc(status: number, payload: any, procedure: string) {
  const entry = Array.isArray(payload) ? payload[0] : payload;
  if (status < 200 || status >= 300 || entry?.error || entry?.result?.data === undefined) {
    // Error messages may include data submitted by users. Log only the procedure and code.
    throw new Error(`${procedure}: HTTP ${status}; ${entry?.error?.data?.code ?? "INVALID_RESPONSE"}`);
  }
  return entry.result.data;
}

export function findNewAssistant(messages: any[], priorIds: Set<string>, answerText: string) {
  const matches = messages.filter((message) =>
    message.role === "assistant" && typeof message.id === "string" && !priorIds.has(message.id) &&
    typeof message.content === "string" && message.content.trim() === answerText.trim(),
  );
  return matches.length === 1 ? matches[0] : undefined;
}

export function evaluateRagTransport(input: {
  httpStatus: number; answerText: string; message: any; type: "grounded" | "unsupported";
  requiredKeywords: string[];
}) {
  const citations = Array.isArray(input.message?.citations) ? input.message.citations : [];
  const hasAnswer = input.answerText.trim().length > 0;
  const technicalPass = input.httpStatus === 200 && hasAnswer && !!input.message &&
    (input.type === "unsupported" || citations.some((citation: any) => typeof citation.snippet === "string" && citation.snippet.trim().length > 0));
  const keywordHits = input.requiredKeywords.filter((keyword) => input.answerText.toLocaleLowerCase().includes(keyword.toLocaleLowerCase()));
  return {
    status: technicalPass ? "PASS" as const : "FAIL" as const,
    scope: "HTTP, phản hồi mới đúng yêu cầu và cấu trúc trích dẫn; không đánh giá ngữ nghĩa",
    keywordHits,
    semanticEvaluation: "PENDING_REVIEW" as const,
    citationSupportEvaluation: "PENDING_REVIEW" as const,
    unsupportedHandlingEvaluation: input.type === "unsupported" ? "PENDING_REVIEW" : "NOT_APPLICABLE",
  };
}

export function checkSubmission(result: any, attempts: any[], uiText: string) {
  const details = Array.isArray(result?.gradingDetails) ? result.gradingDetails : [];
  const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
  const validDetails = details.length > 0 && details.every((d: any) =>
    typeof d.questionId === "string" && finite(d.score) && finite(d.maxScore) &&
    d.maxScore > 0 && d.score >= 0 && d.score <= d.maxScore,
  ) && new Set(details.map((d: any) => d.questionId)).size === details.length;
  const rawScore = details.reduce((sum: number, d: any) => sum + (finite(d.score) ? d.score : 0), 0);
  const maxScore = details.reduce((sum: number, d: any) => sum + (finite(d.maxScore) ? d.maxScore : 0), 0);
  const expectedScore = Math.round(rawScore);
  const expectedPercent = maxScore > 0 ? Math.round(rawScore / maxScore * 100) : 0;
  const apiConsistent = validDetails && result.score === expectedScore && result.maxScore === maxScore && result.percent === expectedPercent;
  const attempt = typeof result?.id === "string" ? attempts.find((a) => a.id === result.id) : undefined;
  const historyConsistent = !!attempt && attempt.score === result.score && attempt.maxScore === result.maxScore && attempt.percent === result.percent;
  const expectedUi = `${expectedScore}/${maxScore}(${expectedPercent}%)`;
  const uiConsistent = uiText.replace(/\s/g, "").includes(expectedUi);
  return { passed: apiConsistent && historyConsistent && uiConsistent, rawScore, expectedScore, expectedPercent, apiConsistent, historyConsistent, uiConsistent, semanticGradingEvaluation: "PENDING_REVIEW" };
}

export function inspectMoodleXml(bytes: Uint8Array) {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const dom = new JSDOM(text, { contentType: "text/xml" });
  try {
    const doc = dom.window.document;
    const questions = Array.from(doc.querySelectorAll('quiz > question[type="multichoice"], quiz > question[type="shortanswer"]'));
    const mcqCount = questions.filter((q) => q.getAttribute("type") === "multichoice").length;
    const shortCount = questions.length - mcqCount;
    const answersValid = questions.every((q) => {
      const answers = Array.from(q.querySelectorAll("answer"));
      return answers.length > 0 && answers.some((a) => a.getAttribute("fraction") === "100") &&
        answers.every((a) => a.querySelector("text") && Number.isFinite(Number(a.getAttribute("fraction"))));
    });
    return { passed: doc.documentElement.tagName === "quiz" && questions.length > 0 && answersValid,
      mcqCount, shortCount, hasCategory: !!doc.querySelector('quiz > question[type="category"]'),
      hasQuizRoot: doc.documentElement.tagName === "quiz", utf8Valid: true,
      moodleImportStatus: "NOT_RUN", answerContentReview: "PENDING_REVIEW" };
  } finally { dom.window.close(); }
}

export function aggregateCaseStatus(statuses: CaseStatus[]) {
  if (statuses.includes("FAIL")) return { status: "FAIL", exitCode: 1 };
  if (!statuses.length || statuses.some((s) => s !== "PASS")) return { status: "INCOMPLETE", exitCode: 2 };
  return { status: "PASS", exitCode: 0 };
}
