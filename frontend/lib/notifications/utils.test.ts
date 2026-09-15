import test from "node:test";
import assert from "node:assert";
import { getUnreadCount, markNotificationRead, markAllRead } from "./utils";

const mockNotifications = [
  { id: "1", title: "A", message: "A", is_read: false, created_at: "2026" },
  { id: "2", title: "B", message: "B", is_read: true, created_at: "2026" },
  { id: "3", title: "C", message: "C", is_read: false, created_at: "2026" },
];

test("Notification Utils", async (t) => {
  await t.test("getUnreadCount returns correct count", () => {
    const count = getUnreadCount(mockNotifications);
    assert.strictEqual(count, 2);
  });

  await t.test("markNotificationRead updates the specific notification", () => {
    const updated = markNotificationRead(mockNotifications, "1");
    assert.strictEqual(updated[0].is_read, true);
    assert.strictEqual(updated[1].is_read, true); // already true
    assert.strictEqual(updated[2].is_read, false); // untouched
  });

  await t.test("markAllRead updates all notifications", () => {
    const updated = markAllRead(mockNotifications);
    assert.ok(updated.every(n => n.is_read === true));
  });
});
