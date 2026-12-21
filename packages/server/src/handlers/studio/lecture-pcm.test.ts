import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adjustExtendedNarration,
  assembleLecturePcm,
  assertExtendedDuration,
} from "./lecture-pcm";

test("extended duration accepts both boundaries and rejects invalid narration", () => {
  assert.doesNotThrow(() => assertExtendedDuration(600));
  assert.doesNotThrow(() => assertExtendedDuration(900));
  for (const seconds of [599.999, 900.001, NaN]) {
    assert.throws(() => assertExtendedDuration(seconds), /600–900/u);
  }
});

test("PCM boundaries count samples and reject malformed segments", () => {
  const out = assembleLecturePcm([Buffer.alloc(48_000), Buffer.alloc(96_000)]);
  assert.equal(out.durationSeconds, 3);
  assert.deepEqual(out.timeline[1], {
    startSeconds: 1,
    endSeconds: 3,
    durationSeconds: 2,
  });
  assert.throws(() => assembleLecturePcm([Buffer.alloc(1)]));
});

test("430-second narration expands selected segments and reuses unchanged PCM", async () => {
  const first = Buffer.alloc(200 * 48_000);
  const second = Buffer.alloc(230 * 48_000);
  const calls: string[] = [];
  const result = await adjustExtendedNarration(
    ["Nền tảng", "Ứng dụng"],
    [first, second],
    async (speech, target) => {
      assert.equal(target, 430);
      return speech + " và ví dụ có nguồn";
    },
    async (speech) => {
      calls.push(speech);
      return Buffer.alloc(430 * 48_000);
    },
  );
  assert.equal(calls.length, 1);
  assert.equal(result.parts[1], second);
  assert.equal(assembleLecturePcm(result.parts).durationSeconds, 660);
});

test("duration adjustment fails closed after two ineffective rounds", async () => {
  let revisions = 0;
  await assert.rejects(
    adjustExtendedNarration(
      ["Nền tảng"],
      [Buffer.alloc(48_000)],
      async (speech) => {
        revisions++;
        return speech;
      },
      async () => {
        throw new Error("Unchanged narration should not be synthesized");
      },
    ),
    /600–900/u,
  );
  assert.equal(revisions, 2);
});
