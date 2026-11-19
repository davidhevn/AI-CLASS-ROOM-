import assert from "node:assert/strict";
import { test } from "node:test";
import { generateExtendedBatch } from "./extended-batch";

const valid = JSON.stringify([
  {
    title: "Khái niệm",
    slideBullets: ["Định nghĩa"],
    speechText: "Giải thích khái niệm A.",
  },
  {
    title: "Ví dụ",
    slideBullets: ["Áp dụng"],
    speechText: "Áp dụng A vào học liệu.",
  },
]);

test("extended batch retries malformed JSON and invalid schema before accepting valid slides", async () => {
  const failures: string[] = [];
  const malformed = '[{"title":"' + "x".repeat(2314) + '" "speechText":"A"}]';
  const responses = [malformed, "[]", valid];
  const result = await generateExtendedBatch(
    async (attempt) => responses[attempt - 1]!,
    [],
    (_, reason) => failures.push(reason),
  );
  assert.equal(result.length, 2);
  assert.deepEqual(failures, ["invalid-json", "invalid-schema"]);
});

test("extended batch exhausts three attempts when narration duplicates an earlier slide", async () => {
  const failures: string[] = [];
  await assert.rejects(
    generateExtendedBatch(
      async () => valid,
      [" GIẢI THÍCH KHÁI NIỆM A. "],
      (_, reason) => failures.push(reason),
    ),
    /3 lần/u,
  );
  assert.deepEqual(failures, ["duplicate", "duplicate", "duplicate"]);
});
