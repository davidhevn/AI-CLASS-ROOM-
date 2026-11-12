import assert from "node:assert/strict";
import { test } from "node:test";
import { APICallError } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import type { PlatformAdapter } from "../adapter";
import { slideDeckAssetHandler } from "../handlers/studio/slide-deck";
import {
  generateSlideDeck,
  renderSlideDeck,
  sampleSlideSources,
} from "./slide-deck";

test("bounds slide context while keeping excerpts past the source preview", () => {
  const result = sampleSlideSources([
    {
      title: "Long PDF",
      fullText: `Opening chapter\n${"x".repeat(640_000)}\nFinal chapter`,
    },
    { title: "Class notes", fullText: "A short related note." },
  ]);
  assert.ok(result.length <= 24_000);
  assert.match(result, /Opening chapter/);
  assert.match(result, /Final chapter/);
  assert.match(result, /A short related note/);
});

const draft = {
  title: "Bảng băm",
  objectives: ["Giải thích va chạm"],
  slides: Array.from({ length: 3 }, (_, i) => ({
    title: `Phần ${i + 1}`,
    bullets: ["Bảng băm ánh xạ khóa vào vị trí lưu trữ."],
    notes: "Giải thích bằng ví dụ.",
  })),
};

test("downloads a PPTX with a Vietnamese filename", async () => {
  const content = {
    ...draft,
    slides: draft.slides.map((slide, i) => ({
      ...slide,
      id: `slide-${i}`,
      layout: "content",
    })),
  };
  const adapter = {
    auth: { api: { getSession: async () => ({ user: { id: "owner" } }) } },
    db: {
      select: () => ({
        from: () => ({
          innerJoin: () => ({
            where: () => ({
              limit: async () => [
                { title: draft.title, content, status: "ready" },
              ],
            }),
          }),
        }),
      }),
    },
  } as unknown as PlatformAdapter;
  const response = await slideDeckAssetHandler(
    new Request("https://example.test/api/studio/slide-decks/test"),
    adapter,
    crypto.randomUUID(),
  );
  assert.equal(response.status, 200);
  assert.match(
    response.headers.get("content-disposition") ?? "",
    /filename\*=UTF-8''B%E1%BA%A3ng-b%C4%83m\.pptx/,
  );
});

function mockResponse(text: string) {
  return {
    content: [{ type: "text" as const, text }],
    finishReason: { unified: "stop" as const, raw: "stop" },
    usage: {
      inputTokens: { total: 5, noCache: 5, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 5, text: 5, reasoning: 0 },
    },
    warnings: [],
  };
}

test("generates an editable deck after one invalid model response", async () => {
  const model = new MockLanguageModelV3({
    doGenerate: async ({ responseFormat }) =>
      mockResponse(
        responseFormat?.type === "json"
          ? "Invalid JSON"
          : JSON.stringify(draft),
      ),
  });
  const deck = await generateSlideDeck(model, "Generate three slides.", 3);
  assert.equal(model.doGenerateCalls.length, 2);
  assert.equal(model.doGenerateCalls[0].responseFormat?.type, "json");
  assert.deepEqual(
    deck.slides.map((slide) => slide.id),
    ["slide-1", "slide-2", "slide-3"],
  );
  assert.equal(deck.slides[2].layout, "summary");
  const pptx = await renderSlideDeck(deck);
  assert.equal(pptx.readUInt32LE(0), 0x04034b50);
  assert.ok(pptx.includes(Buffer.from("ppt/slides/slide3.xml")));
});

test("rejects the wrong slide count after the fallback", async () => {
  const response = mockResponse(JSON.stringify(draft));
  const model = new MockLanguageModelV3({ doGenerate: response });
  await assert.rejects(
    generateSlideDeck(model, "Generate four slides.", 4),
    /could not be validated/,
  );
  assert.equal(model.doGenerateCalls.length, 2);
});

test("falls back to plain JSON generation on non-400 APICallError and strips think tags", async () => {
  const model = new MockLanguageModelV3({
    doGenerate: async ({ responseFormat }) => {
      if (responseFormat?.type === "json") {
        throw new APICallError({
          message: "",
          url: "https://token-api.fpt.ai/v1/chat/completions",
          requestBodyValues: {},
          statusCode: 500,
        });
      }
      return mockResponse(`<think>reasoning</think>\n${JSON.stringify(draft)}`);
    },
  });
  const deck = await generateSlideDeck(model, "Generate three slides.", 3);
  assert.equal(model.doGenerateCalls.length, 2);
  assert.equal(deck.slides.length, 3);
  assert.equal(deck.title, "Bảng băm");
});
