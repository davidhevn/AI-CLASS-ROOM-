import assert from "node:assert/strict";
import { test } from "node:test";
import type { PlatformAdapter } from "./adapter";
import { adminMigrateHandler } from "./handlers/admin/migrate";
import { filesHandler } from "./handlers/files";
import { consumeAiQuota } from "./rate-limit";

test("anonymous file request is rejected before storage access", async () => {
  const adapter = {
    auth: { api: { getSession: async () => null } },
  } as unknown as PlatformAdapter;
  const response = await filesHandler(
    new Request("https://example.test/api/files/..%2Ffixture.txt"),
    adapter,
  );
  assert.equal(response.status, 401);
});

test("authenticated file requests without an ownership match do not read storage", async () => {
  const adapter = {
    auth: { api: { getSession: async () => ({ user: { id: "other-user" } }) } },
    db: {
      select: () => ({
        from: () => ({
          innerJoin: () => ({ where: () => ({ limit: async () => [] }) }),
        }),
      }),
    },
    storage: { name: "local" },
  } as unknown as PlatformAdapter;
  const response = await filesHandler(
    new Request("https://example.test/api/files/notebooks%2Fsample.txt"),
    adapter,
  );
  assert.equal(response.status, 404);
});

test("a logged-in user without the migration token cannot reach database writes", async () => {
  const previous = process.env.ADMIN_MIGRATION_SECRET;
  process.env.ADMIN_MIGRATION_SECRET =
    "fixture-migration-token-do-not-use-in-production";
  try {
    const adapter = {
      auth: { api: { getSession: async () => ({ user: { id: "member" } }) } },
    } as unknown as PlatformAdapter;
    const response = await adminMigrateHandler(
      new Request("https://example.test/api/admin/migrate?step=all", {
        method: "POST",
      }),
      adapter,
    );
    assert.equal(response.status, 401);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_MIGRATION_SECRET;
    else process.env.ADMIN_MIGRATION_SECRET = previous;
  }
});

test("owned source files are downloadable with a safe content type", async () => {
  const adapter = {
    auth: { api: { getSession: async () => ({ user: { id: "owner" } }) } },
    db: {
      select: () => ({
        from: () => ({
          innerJoin: () => ({
            where: () => ({ limit: async () => [{ id: "owned-source" }] }),
          }),
        }),
      }),
    },
    storage: {
      name: "local",
      read: async (key: string) => {
        assert.equal(key, "notebooks/sample.html");
        return { body: Buffer.from("fixture"), contentType: "text/html" };
      },
    },
  } as unknown as PlatformAdapter;
  const response = await filesHandler(
    new Request("https://example.test/api/files/notebooks%2Fsample.html"),
    adapter,
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-disposition"), "attachment");
  assert.equal(
    response.headers.get("content-type"),
    "application/octet-stream",
  );
  assert.equal(await response.text(), "fixture");
});

test("owned R2 audio receives a fresh private playback URL", async () => {
  const key = `audio/${crypto.randomUUID()}.mp3`;
  const adapter = {
    auth: { api: { getSession: async () => ({ user: { id: "owner" } }) } },
    db: {
      select: () => ({
        from: () => ({
          innerJoin: () => ({
            where: () => ({
              limit: async () => [{ content: { storageProvider: "r2" } }],
            }),
          }),
        }),
      }),
    },
    storage: {
      name: "r2",
      getSignedUrl: async (requestedKey: string, expiresIn: number) => {
        assert.equal(requestedKey, key);
        assert.equal(expiresIn, 300);
        return "https://example.test/temporary-audio";
      },
    },
  } as unknown as PlatformAdapter;
  const response = await filesHandler(
    new Request(`https://example.test/api/files/${encodeURIComponent(key)}`),
    adapter,
  );
  assert.equal(response.status, 302);
  assert.equal(
    response.headers.get("location"),
    "https://example.test/temporary-audio",
  );
  assert.equal(response.headers.get("cache-control"), "private, no-store");
});

test("AI quota limits requests per user and separates chat from generation", () => {
  const user = crypto.randomUUID();
  for (let n = 0; n < 6; n++)
    assert.equal(consumeAiQuota(user, "generation"), true);
  assert.equal(consumeAiQuota(user, "generation"), false);
  assert.equal(consumeAiQuota(user, "chat"), true);
  assert.equal(consumeAiQuota(crypto.randomUUID(), "generation"), true);
});
