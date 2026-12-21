import { describe, expect, test } from "bun:test";
import { aggregateCaseStatus, checkSubmission, evaluateRagTransport, findNewAssistant, inspectMoodleXml, requireQaCredentials, unwrapTrpc } from "./acceptance-evidence";

describe("acceptance evidence must fail closed", () => {
  test("missing credentials are blocked without fallback", () => {
    expect(() => requireQaCredentials({})).toThrow("BLOCKED");
  });
  test("HTTP 200 with tRPC error is not success", () => {
    expect(() => unwrapTrpc(200, [{ error: { data: { code: "UNAUTHORIZED" } } }], "review")).toThrow("UNAUTHORIZED");
  });
  test("old or ambiguous matching answers cannot supply citations", () => {
    const old = { id: "old", role: "assistant", content: "same" };
    const fresh = { ...old, id: "new" };
    expect(findNewAssistant([old], new Set(["old"]), "same")).toBeUndefined();
    expect(findNewAssistant([old, fresh], new Set(["old"]), "same")).toEqual(fresh);
    expect(findNewAssistant([fresh, { ...fresh, id: "new2" }], new Set(), "same")).toBeUndefined();
  });
  test("keywords and citations never count as semantic validation", () => {
    const check = evaluateRagTransport({ httpStatus: 200, answerText: "85% is wrong", message: { citations: [{ snippet: "unrelated" }] }, type: "grounded", requiredKeywords: ["85%"] });
    expect(check.status).toBe("PASS");
    expect(check.semanticEvaluation).toBe("PENDING_REVIEW");
    expect(check.citationSupportEvaluation).toBe("PENDING_REVIEW");
  });
  test("unsupported questions may cite sources while abstaining; still require review", () => {
    expect(evaluateRagTransport({ httpStatus: 200, answerText: "The source does not specify a price", message: { citations: [{ snippet: "Source" }] }, type: "unsupported", requiredKeywords: [] }).unsupportedHandlingEvaluation).toBe("PENDING_REVIEW");
  });
  test("grading uses unrounded total for percent and checks API/UI/history", () => {
    const result = { id: "a", score: 13, maxScore: 60, percent: 21, gradingDetails: [{ questionId: "q1", score: 10, maxScore: 30 }, { questionId: "q2", score: 2.5, maxScore: 30 }] };
    expect(checkSubmission(result, [result], "13/60 (21%)").passed).toBe(true);
    expect(checkSubmission({ ...result, percent: 22 }, [result], "13/60 (22%)").passed).toBe(false);
    expect(checkSubmission(result, [{ ...result, id: "old" }], "13/60 (21%)").passed).toBe(false);
    expect(checkSubmission(result, [result], "10/60 (17%)").passed).toBe(false);
    expect(checkSubmission({ ...result, gradingDetails: [] }, [result], "13/60 (21%)").passed).toBe(false);
  });
  test("Moodle structure check rejects malformed/HTML/missing answers and never claims import", () => {
    const encode = (s: string) => new TextEncoder().encode(s);
    expect(() => inspectMoodleXml(encode("<quiz>"))).toThrow();
    expect(inspectMoodleXml(encode("<html><body>Error</body></html>")).passed).toBe(false);
    expect(inspectMoodleXml(encode('<quiz><question type="multichoice"/></quiz>')).passed).toBe(false);
    const result = inspectMoodleXml(encode('<quiz><question type="shortanswer"><answer fraction="100"><text>Tiếng Việt</text></answer></question></quiz>'));
    expect(result.passed).toBe(true);
    expect(result.moodleImportStatus).toBe("NOT_RUN");
    expect(() => inspectMoodleXml(new Uint8Array([0xff]))).toThrow();
  });
  test("not run / pending / empty runs cannot exit success", () => {
    expect(aggregateCaseStatus(["PASS", "PENDING_REVIEW"]).exitCode).toBe(2);
    expect(aggregateCaseStatus(["PASS", "NOT_RUN"]).exitCode).toBe(2);
    expect(aggregateCaseStatus([]).exitCode).toBe(2);
    expect(aggregateCaseStatus(["PASS", "FAIL"]).exitCode).toBe(1);
    expect(aggregateCaseStatus(["PASS"]).exitCode).toBe(0);
  });
});
