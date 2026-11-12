import { expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createLocalStorageProvider } from "./local";

test("local storage rejects traversal on read, write and delete", async () => {
  const fixture = await mkdtemp(path.join(tmpdir(), "classroom-storage-test-"));
  try {
    await writeFile(path.join(fixture, "outside.txt"), "fixture");
    const storage = createLocalStorageProvider(path.join(fixture, "storage"));
    await storage.upload({
      key: "notebooks/sample.txt",
      body: Buffer.from("safe"),
    });
    expect((await storage.read("notebooks/sample.txt")).body.toString()).toBe(
      "safe",
    );
    for (const key of [
      "../outside.txt",
      "..\\outside.txt",
      "notebooks/../../outside.txt",
      "/outside.txt",
      "C:/outside.txt",
      "sample.txt:stream",
    ]) {
      await expect(storage.read(key)).rejects.toThrow("Invalid storage key");
      await expect(
        storage.upload({ key, body: Buffer.from("bad") }),
      ).rejects.toThrow();
      await expect(storage.delete(key)).rejects.toThrow();
    }
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
