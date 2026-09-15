import test from "node:test";
import assert from "node:assert";
import { filterLectures } from "./filters";

const mockLectures = [
  { id: "1", title: "Math 101", description: "Basic math", embedding_status: "done", created_at: "2026-01-01T00:00:00Z", profiles: { full_name: "Dr. Smith" } },
  { id: "2", title: "Physics 101", description: "Basic physics", embedding_status: "pending", created_at: "2026-01-02T00:00:00Z", profiles: { full_name: "Dr. Jones" } },
  { id: "3", title: "Advanced Math", description: "Hard math", embedding_status: "processing", created_at: "2026-01-03T00:00:00Z", profiles: null },
];

test("filterLectures", async (t) => {
  await t.test("filters by text query (title, description, author)", () => {
    // RED: We test the exact seam.
    const result = filterLectures(mockLectures, "math", "", "newest");
    assert.strictEqual(result.length, 2);
    assert.strictEqual(result[0].id, "3"); // Newest first
    assert.strictEqual(result[1].id, "1");
  });

  await t.test("filters by status", () => {
    const result = filterLectures(mockLectures, "", "pending", "newest");
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].id, "2");
  });

  await t.test("sorts by alphabet (A-Z)", () => {
    const result = filterLectures(mockLectures, "", "", "alpha_asc");
    assert.strictEqual(result[0].title, "Advanced Math");
    assert.strictEqual(result[1].title, "Math 101");
    assert.strictEqual(result[2].title, "Physics 101");
  });
});
