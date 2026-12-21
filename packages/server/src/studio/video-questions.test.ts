import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { getVideoTranscript, validateVideoAnswer } from "./video-questions";

const segments = getVideoTranscript({
  segments: [
    {
      title: "Intro",
      startSeconds: 0,
      endSeconds: 10,
      speechText: "This section introduces vectors.",
    },
    {
      title: "Example",
      startSeconds: 10,
      endSeconds: 25,
      speechText: "Cosine similarity compares the direction of vectors.",
    },
  ],
});

describe("video transcript answers", () => {
  test("uses the stored timestamp and exact excerpt", () => {
    const result = validateVideoAnswer(
      JSON.stringify({
        answer: "It compares direction.",
        citations: [
          {
            segment: 2,
            quote: "compares the direction of vectors",
            seconds: 55,
          },
        ],
      }),
      segments,
    );
    assert.equal(result.citations[0]?.seconds, 10);
  });

  test("rejects an excerpt on the wrong segment and unsupported answer without evidence", () => {
    assert.throws(
      () =>
        validateVideoAnswer(
          JSON.stringify({
            answer: "It compares direction.",
            citations: [
              { segment: 1, quote: "compares the direction of vectors" },
            ],
          }),
          segments,
        ),
      /Invalid video evidence/,
    );
    assert.throws(
      () =>
        validateVideoAnswer(
          '{"answer":"unsupported","citations":[]}',
          segments,
        ),
      /Missing video evidence/,
    );
  });

  test("returns an explicit no-answer result", () => {
    assert.deepEqual(
      validateVideoAnswer('{"answer":null,"citations":[]}', segments),
      { answer: null, citations: [] },
    );
  });

  test("accepts a trailing quote observed in a real Ollama response", () => {
    assert.deepEqual(
      validateVideoAnswer('{"answer":null,"citations":[]}"', segments),
      { answer: null, citations: [] },
    );
  });

  test("normalizes a numeric answer and segment string while validating the quote", () => {
    const result = validateVideoAnswer(
      '{"answer":500,"citations":[{"segment":"2","quote":"compares the direction of vectors"}]}',
      segments,
    );
    assert.equal(result.answer, "500");
    assert.equal(result.citations[0]?.seconds, 10);
    assert.deepEqual(
      validateVideoAnswer(
        '{"answer":null,"citations":[{"segment":"1"}]}',
        segments,
      ),
      { answer: null, citations: [] },
    );
  });

  test("maps a raw provider quote only if its source segment is unique", () => {
    const text =
      '{"answer":"Direction","citations":["compares the direction of vectors"]}';
    assert.equal(validateVideoAnswer(text, segments).citations[0]?.seconds, 10);
    const segment = segments[1];
    assert.ok(segment);
    assert.throws(
      () =>
        validateVideoAnswer(text, [...segments, { ...segment, segment: 3 }]),
      /Invalid video evidence/,
    );
  });
});
