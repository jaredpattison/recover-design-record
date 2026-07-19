import assert from "node:assert/strict";
import test from "node:test";

import { executeCodexRequest } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/codex-process.mjs";

test("keeps nested Codex output quiet but includes diagnostics on failure", async () => {
  await assert.rejects(
    () =>
      executeCodexRequest({
        command: process.execPath,
        args: ["-e", "process.stdin.resume(); process.stderr.write('structured output failed'); process.exitCode = 3"],
        prompt: "request",
      }),
    /structured output failed/,
  );
});
