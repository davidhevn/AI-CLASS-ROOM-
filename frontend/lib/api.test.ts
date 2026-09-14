import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getApiBaseUrl, apiUrl, apiErrorMessage } from "./api";
import { formatPrice } from "./format";
import { cn } from "./utils";

describe("Frontend API Client and Utilities", () => {
  describe("getApiBaseUrl", () => {
    it("returns local URL when NEXT_PUBLIC_API_URL is unset in dev", () => {
      const origEnv = process.env.NEXT_PUBLIC_API_URL;
      const origNodeEnv = process.env.NODE_ENV;
      delete process.env.NEXT_PUBLIC_API_URL;
      // @ts-expect-error override in test
      process.env.NODE_ENV = "development";

      const url = getApiBaseUrl();
      assert.equal(url, "http://127.0.0.1:8000");

      process.env.NEXT_PUBLIC_API_URL = origEnv;
      // @ts-expect-error restore
      process.env.NODE_ENV = origNodeEnv;
    });

    it("upgrades http to https for fly.dev domain in production", () => {
      const origEnv = process.env.NEXT_PUBLIC_API_URL;
      process.env.NEXT_PUBLIC_API_URL = "http://my-backend.fly.dev";

      const url = getApiBaseUrl();
      assert.equal(url, "https://my-backend.fly.dev");

      process.env.NEXT_PUBLIC_API_URL = origEnv;
    });
  });

  describe("apiUrl", () => {
    it("appends trailing slash for collections", () => {
      const url = apiUrl("/api/quizzes");
      assert.match(url, /\/api\/quizzes\/$/);
    });

    it("preserves query params while ensuring collection slash", () => {
      const url = apiUrl("/api/quizzes?lecture_id=123");
      assert.match(url, /\/api\/quizzes\/\?lecture_id=123$/);
    });

    it("does not append extra slash for non-collection endpoints", () => {
      const url = apiUrl("/api/health");
      assert.match(url, /\/api\/health$/);
    });
  });

  describe("apiErrorMessage", () => {
    it("extracts detail message from JSON response", async () => {
      const mockResponse = new Response(JSON.stringify({ detail: "Không có quyền truy cập" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
      const msg = await apiErrorMessage(mockResponse);
      assert.equal(msg, "Không có quyền truy cập");
    });

    it("falls back to status code for non-json responses", async () => {
      const mockResponse = new Response("Bad Gateway", {
        status: 502,
        headers: { "Content-Type": "text/html" },
      });
      const msg = await apiErrorMessage(mockResponse, "Lỗi máy chủ");
      assert.equal(msg, "Lỗi máy chủ (502)");
    });
  });

  describe("Formatting and Styling", () => {
    it("formats currency in VND correctly", () => {
      const formatted = formatPrice(150000);
      assert.match(formatted, /150/);
      assert.match(formatted, /₫|VND/);
    });

    it("merges tailwind class names properly", () => {
      const merged = cn("p-4 bg-red-500", "p-8", { "text-white": true, "hidden": false });
      assert.equal(merged, "bg-red-500 p-8 text-white");
    });
  });

  describe("Workflow Keep-Alive Configuration", () => {
    it("targets /health for backend keep-alive ping to survive DB downtime", async () => {
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      const workflowPath = path.resolve(process.cwd(), "../.github/workflows/keep-alive.yml");
      const content = await fs.readFile(workflowPath, "utf-8");
      assert.match(content, /\${{\s*secrets\.NEXT_PUBLIC_API_URL\s*}}\/health/);
      assert.doesNotMatch(content, /\${{\s*secrets\.NEXT_PUBLIC_API_URL\s*}}\/ready/);
    });

    it("configures safe overrides for nanoid and postcss in package.json", async () => {
      const fs = await import("node:fs/promises");
      const path = await import("node:path");
      const pkgPath = path.resolve(process.cwd(), "package.json");
      const pkg = JSON.parse(await fs.readFile(pkgPath, "utf-8"));
      assert.ok(pkg.overrides, "overrides should be defined");
      assert.ok(pkg.overrides.nanoid, "nanoid override should be defined");
      assert.ok(pkg.overrides.postcss, "postcss override should be defined");
    });
  });
});


