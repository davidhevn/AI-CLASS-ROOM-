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

  test("exports rubric answers as teacher-graded essays, not exact-match short answers", () => {
    const xml = exportToMoodleXml(sampleQuestions, "Kiểm tra FPT AI");
    expect(xml).toContain(`<?xml version="1.0" encoding="UTF-8"?>`);
    expect(xml).toContain(`<quiz>`);
    expect(xml).toContain(`<question type="category">`);
    expect(xml).toContain(`$course$/Kiểm tra FPT AI`);
    expect(xml).toContain(`<question type="multichoice">`);
    expect(xml).toContain(`fraction="100"`);
    expect(xml).toContain(`fraction="0"`);
    expect(xml).toContain(`<question type="essay">`);
    expect(xml).not.toContain(`<question type="shortanswer">`);
    expect(xml).toContain(`<graderinfo format="html">`);
    const essay = xml.split('<question type="essay">')[1];
    expect(essay).not.toContain('<answer fraction="100"');
    expect(essay).toContain("Nêu được tính song song");
    expect(xml).toContain(`Self-Attention cho phép tính toán song song`);
    expect(xml).toContain(`ICTU`);
    expect(xml).toContain(`</quiz>`);
  });

  test("preserves exact-match answers when no rubric is present", () => {
    const question = { ...sampleQuestions[1]!, modelAnswer: "Hà Nội", rubric: null };
    const xml = exportToMoodleXml([question]);
    expect(xml).toContain('<question type="shortanswer">');
    expect(xml).toContain('<answer fraction="100" format="plain_text">');
    expect(xml).toContain('<text>Hà Nội</text>');
    expect(exportToGift([question])).toContain('=Hà Nội');
  });

  test("exports GIFT rubric questions with an empty essay response block", () => {
    const gift = exportToGift([sampleQuestions[1]!]);
    expect(gift).toContain('RNN. {}');
    expect(gift).not.toContain('=Self-Attention');
    expect(gift).toContain('// Rubric:');
  });

  test("escapes custom metadata that could break XML comments or CDATA", () => {
    const xml = exportToMoodleXml(sampleQuestions, 'A & B', {
      ...buildWatermark('ID--123-'),
      systemName: 'A < B', notice: 'Test ]]> & -- end-',
    });
    expect(xml).not.toContain('<!-- Test ]]> & --');
    expect(xml).toContain('Test ]]&gt; &amp; -- end-');
    expect(xml).toContain('A &lt; B ICTU');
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
