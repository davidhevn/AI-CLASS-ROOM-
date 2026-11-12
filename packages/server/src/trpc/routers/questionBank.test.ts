import assert from "node:assert/strict";
import { test } from "node:test";
import type { PlatformAdapter } from "../../adapter";
import { questionBankRouter } from "./questionBank";

test("an ungraded short answer does not create a scored attempt", async () => {
  const examId = crypto.randomUUID();
  const questionId = crypto.randomUUID();
  const rows = [
    [{ id: examId, questionIds: [questionId] }],
    [{ id: questionId, type: "short" }],
  ];
  let inserts = 0;
  const adapter = {
    db: {
      select: () => ({
        from: () => ({
          where: () => {
            const result = rows.shift();
            return Object.assign(Promise.resolve(result), {
              limit: async () => result,
            });
          },
        }),
      }),
      insert: () => {
        inserts++;
        throw new Error("Unexpected attempt insert");
      },
    },
  } as unknown as PlatformAdapter;
  const caller = questionBankRouter.createCaller({
    adapter,
    session: null,
    user: { id: crypto.randomUUID() },
  });

  await assert.rejects(
    caller.submitExam({ examId, answers: { [questionId]: "My answer" } }),
    { code: "PRECONDITION_FAILED" },
  );
  assert.equal(inserts, 0);
});
