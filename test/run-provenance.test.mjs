import assert from "node:assert/strict";
import test from "node:test";

import { buildRunProvenance } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/run-provenance.mjs";

test("builds versioned provenance from the pinned repository and input hash", () => {
  assert.deepEqual(
    buildRunProvenance({
      mode: "live",
      repositoryCommit: "a3b818a98cf41ee0e8925ad4f3e4454c45dd7b02",
      inputHash: "a".repeat(64),
    }),
    {
      mode: "live",
      repositoryCommit: "a3b818a98cf41ee0e8925ad4f3e4454c45dd7b02",
      inputHash: `sha256:${"a".repeat(64)}`,
      skillVersion: "0.1.0",
      promptVersion: "1.1.0",
      schemaVersion: "1.0.0",
      reconstructionModel: "gpt-5.6-terra",
    },
  );
});

test("rejects a non-SHA-256 input digest", () => {
  assert.throws(
    () => buildRunProvenance({ mode: "live", repositoryCommit: "abc1234", inputHash: "short" }),
    /SHA-256/,
  );
});
