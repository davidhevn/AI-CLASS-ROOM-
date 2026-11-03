import { describe, expect, test } from "bun:test";
import {
  cosineSimilarity,
  dedupeCandidates,
  extractJsonArray,
  InsufficientQuestionsError,
  normalizeGenerated,
  selectExamQuestions,
  splitPlanIntoBatches,
} from "./question-bank";

describe("extractJsonArray", () => {
  test("bỏ code fence", () => {
    expect(extractJsonArray('```json\n[{"a":1}]\n```')).toEqual([{ a: 1 }]);
  });
  test("cắt lời dẫn trước và sau", () => {
    expect(extractJsonArray('Đây là kết quả: [1,2] cảm ơn')).toEqual([1, 2]);
  });
  test("object bọc array", () => {
    expect(extractJsonArray('{"questions":[{"x":1}]}')).toEqual([{ x: 1 }]);
  });
  test("rác trả về mảng rỗng", () => {
    expect(extractJsonArray("không phải json")).toEqual([]);
  });
});

describe("normalizeGenerated", () => {
  test("giữ mcq hợp lệ, bỏ mcq sai số lựa chọn, chuẩn hoá bloom", () => {
    const out = normalizeGenerated(
      [
        { type: "mcq", question: "Q1", options: ["a", "b", "c", "d"], answerIndex: 2, bloom: "Apply", chunk: 1 },
        { type: "mcq", question: "Q2", options: ["a", "b"], answerIndex: 0 },
        { type: "mcq", question: "Q3", options: ["a", "b", "c", "d"], answer: "B", bloom: "xyz", chunk: 9 },
        { type: "short", question: "Q4", modelAnswer: "ans", rubric: "r", bloom: "evaluate" },
        { type: "short", question: "Q5" },
      ],
      3,
    );
    expect(out.map((q) => q.question)).toEqual(["Q1", "Q3", "Q4"]);
    expect(out[0].bloomLevel).toBe("apply");
    expect(out[0].chunk).toBe(1);
    expect(out[1].answerIndex).toBe(1);
    expect(out[1].bloomLevel).toBe("understand");
    expect(out[1].chunk).toBeNull();
    expect(out[2].type).toBe("short");
  });
});

describe("cosine + dedupe", () => {
  test("cosine cơ bản", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosineSimilarity([1], [1, 2])).toBe(0);
  });
  test("loại trùng với câu đã có và trong cùng mẻ", () => {
    const kept = dedupeCandidates(
      [
        { text: "A?", embedding: [1, 0, 0] },
        { text: "B?", embedding: [0, 1, 0] },
        { text: "B2?", embedding: [0, 0.99, 0.05] },
        { text: "  b ", embedding: null },
        { text: "C?", embedding: [0, 0, 1] },
      ],
      [{ text: "Old", embedding: [0.98, 0.1, 0] }],
    );
    expect(kept).toEqual([1, 4]);
  });
});

describe("selectExamQuestions", () => {
  const pool = [
    { id: "r1", bloomLevel: "remember" as const, usedCount: 2 },
    { id: "r2", bloomLevel: "remember" as const, usedCount: 0 },
    { id: "r3", bloomLevel: "remember" as const, usedCount: 1 },
    { id: "u1", bloomLevel: "understand" as const, usedCount: 0 },
  ];
  test("ưu tiên usedCount thấp, không lặp", () => {
    const ids = selectExamQuestions(pool, { remember: 2, understand: 1 }, () => 0.5);
    expect(ids).toEqual(["r2", "r3", "u1"]);
    expect(new Set(ids).size).toBe(ids.length);
  });
  test("báo thiếu theo từng mức", () => {
    try {
      selectExamQuestions(pool, { understand: 3, apply: 1 });
      throw new Error("expected throw");
    } catch (e) {
      expect(e).toBeInstanceOf(InsufficientQuestionsError);
      expect((e as InsufficientQuestionsError).shortages).toEqual({ understand: 2, apply: 1 });
    }
  });
});

describe("splitPlanIntoBatches", () => {
  test("chia mẻ tối đa 8", () => {
    const batches = splitPlanIntoBatches({ remember: 5, apply: 6 });
    expect(batches).toEqual([{ remember: 5, apply: 3 }, { apply: 3 }]);
  });
});
