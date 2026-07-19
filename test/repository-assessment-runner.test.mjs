import assert from "node:assert/strict";
import test from "node:test";

import { buildRepositoryAssessmentRequest } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/repository-assessment-runner.mjs";

test("builds a read-only assessment request without forcing conflicts", () => {
  const request = buildRepositoryAssessmentRequest({
    record: {
      claims: [
        { id: "decision-1", kind: "decision", text: "Use a worker.", approved: true },
        { id: "proposal-1", kind: "proposal", text: "Use Kafka.", approved: false },
      ],
    },
    repositoryCommit: "abc1234",
    repoRoot: "/repo",
    schemaPath: "/plugin/repository-assessment.schema.json",
    outputPath: "/run/assessment.json",
  });

  assert.equal(request.command, "codex");
  assert.ok(request.args.includes("read-only"));
  assert.ok(request.args.includes("--skip-git-repo-check"));
  assert.ok(request.args.includes("/repo"));
  assert.match(request.prompt, /Zero contradicted claims is valid/);
  assert.match(request.prompt, /decision-1/);
  assert.doesNotMatch(request.prompt, /proposal-1/);
  assert.match(request.prompt, /Do not run repository scripts/);
  assert.match(request.prompt, /Missing implementation of a future decision is not a contradiction/);
});
