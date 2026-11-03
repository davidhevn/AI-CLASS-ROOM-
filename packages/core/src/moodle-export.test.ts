import { describe, expect, test } from "bun:test";
import {
  buildWatermark,
  exportToGift,
  exportToMoodleXml,
  type ExportableQuestion,
} from "./moodle-export";

describe("Moodle Export (XML & GIFT) + Watermark", () => {
  const sampleQuestions: ExportableQuestion[] = [
    {
      id: "q1",
      type: "mcq",
      question: "Kiến trúc Transformer xuất hiện năm nào?",
      options: ["2016", "2017", "2018", "2019"],
      answerIndex: 1,
      modelAnswer: null,
      rubric: null,
      bloomLevel: "remember",
      difficulty: "easy",
      explanation: "Công bố trong bài báo 'Attention Is All You Need' năm 2017.",
      sourceExcerpt: "Transformer ra đời năm 2017.",
    },
    {
      id: "q2",
      type: "short",
      question: "Trình bày ưu điểm chính của cơ chế Self-Attention so với RNN.",
      options: null,
      answerIndex: null,
      modelAnswer: "Self-Attention cho phép tính toán song song toàn chuỗi, không bị nghẽn tuần tự như RNN.",
      rubric: "- Nêu được tính song song (5đ)\n- Nêu được xử lý phụ thuộc xa (5đ)",
      bloomLevel: "analyze",
      difficulty: "medium",
      explanation: "RNN xử lý tuần tự từng token, trong khi Self-Attention tính toán ma trận trực tiếp.",
    },
  ];

  test("buildWatermark contains ICTU notice", () => {
    const wm = buildWatermark("TEST-DOC-123");
    expect(wm.documentId).toBe("TEST-DOC-123");
    expect(wm.institution).toContain("ICTU");
    expect(wm.notice).toContain("AI Class Room");
  });

  test("exportToMoodleXml generates valid XML with category, multichoice and shortanswer", () => {
    const xml = exportToMoodleXml(sampleQuestions, "Kiểm tra FPT AI");
    expect(xml).toContain(`<?xml version="1.0" encoding="UTF-8"?>`);
    expect(xml).toContain(`<quiz>`);
    expect(xml).toContain(`<question type="category">`);
    expect(xml).toContain(`$course$/Kiểm tra FPT AI`);
    expect(xml).toContain(`<question type="multichoice">`);
    expect(xml).toContain(`fraction="100"`);
    expect(xml).toContain(`fraction="0"`);
    expect(xml).toContain(`<question type="shortanswer">`);
    expect(xml).toContain(`Self-Attention cho phép tính toán song song`);
    expect(xml).toContain(`ICTU`);
    expect(xml).toContain(`</quiz>`);
  });

  test("exportToGift generates valid GIFT syntax", () => {
    const gift = exportToGift(sampleQuestions, "Kiểm tra FPT AI");
    expect(gift).toContain(`$CATEGORY: $course$/Kiểm tra FPT AI`);
    expect(gift).toContain(`::Câu 1::`);
    expect(gift).toContain(`=2017`);
    expect(gift).toContain(`~2016`);
    expect(gift).toContain(`::Câu 2::`);
    expect(gift).toContain(`ICTU`);
  });
});
