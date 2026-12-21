import { describe, expect, test } from "bun:test";
import { fitMindmapToContainer } from "./mindmap-fit";

describe("fitMindmapToContainer", () => {
  test("sets concrete pixel width/height before calling fit so markmap never reads relative SVGLength", () => {
    const attrs: Record<string, string> = {};
    const calls: string[] = [];

    const fakeSvg = {
      getBoundingClientRect: () => ({ width: 1366, height: 759 }),
      setAttribute: (name: string, value: string) => {
        attrs[name] = value;
        calls.push(`setAttribute:${name}=${value}`);
      },
    };

    const fakeMm = {
      fit: () => {
        calls.push("fit");
      },
    };

    const result = fitMindmapToContainer(fakeSvg, fakeMm);

    expect(result).toBe(true);
    expect(attrs.width).toBe("1366");
    expect(attrs.height).toBe("759");
    expect(calls).toEqual([
      "setAttribute:width=1366",
      "setAttribute:height=759",
      "fit",
    ]);
  });

  test("does not call fit when container has zero width or height", () => {
    let fitCalled = false;
    const fakeSvg = {
      getBoundingClientRect: () => ({ width: 0, height: 400 }),
      setAttribute: () => {},
    };
    const fakeMm = {
      fit: () => {
        fitCalled = true;
      },
    };

    const result = fitMindmapToContainer(fakeSvg, fakeMm);

    expect(result).toBe(false);
    expect(fitCalled).toBe(false);
  });

  test("returns false safely when svg or markmap instance is null", () => {
    expect(fitMindmapToContainer(null, null)).toBe(false);
    expect(
      fitMindmapToContainer(
        {
          getBoundingClientRect: () => ({ width: 800, height: 600 }),
          setAttribute: () => {},
        },
        null,
      ),
    ).toBe(false);
  });
});
