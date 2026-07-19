import assert from "node:assert/strict";
import { execFile as execFileCallback } from "node:child_process";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import test from "node:test";

import { validateRepositoryAssessment } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/repository-assessment-validator.mjs";

const execFile = promisify(execFileCallback);
const record = {
  claims: [
    { id: "decision-1", approved: true },
    { id: "proposal-1", approved: false },
  ],
};

async function makeRepository(contents) {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), "assessment-validator-"));
  await execFile("git", ["init", "-b", "main", repoRoot]);
  await execFile("git", ["-C", repoRoot, "config", "user.name", "Test Author"]);
  await execFile("git", ["-C", repoRoot, "config", "user.email", "test@example.com"]);
  await writeFile(path.join(repoRoot, "index.ts"), contents);
  await execFile("git", ["-C", repoRoot, "add", "index.ts"]);
  await execFile("git", ["-C", repoRoot, "commit", "-m", "fixture"]);
  const { stdout } = await execFile("git", ["-C", repoRoot, "rev-parse", "HEAD"], {
    encoding: "utf8",
  });
  return { repoRoot, repositoryCommit: stdout.trim() };
}

test("accepts one evidence-backed status per approved claim", async () => {
  const { repoRoot, repositoryCommit } = await makeRepository("one\ntwo\nthree\n");

  const errors = await validateRepositoryAssessment(
    {
      repositoryCommit,
      results: [
        {
          claimId: "decision-1",
          status: "contradicted",
          summary: "Current behavior differs.",
          facts: [
            {
              id: "fact-1",
              statement: "Line two differs.",
              path: "index.ts",
              startLine: 2,
              endLine: 2,
              verified: true,
            },
          ],
        },
      ],
    },
    record,
    repoRoot,
  );

  assert.deepEqual(errors, []);
});

test("rejects missing claims, forced statuses without facts, and invalid line evidence", async () => {
  const { repoRoot, repositoryCommit } = await makeRepository("one\ntwo\n");

  const errors = await validateRepositoryAssessment(
    {
      repositoryCommit,
      results: [
        {
          claimId: "unexpected",
          status: "supported",
          summary: "Unsupported.",
          facts: [
            {
              id: "fact-1",
              statement: "Outside file.",
              path: "../secret.txt",
              startLine: 9,
              endLine: 9,
              verified: true,
            },
          ],
        },
      ],
    },
    record,
    repoRoot,
  );

  assert.deepEqual(errors, [
    "assessment missing approved claim decision-1",
    "assessment includes unapproved or unknown claim unexpected",
    "fact fact-1 path escapes repository: ../secret.txt",
  ]);
});

test("validates line evidence against the pinned commit, not dirty worktree content", async () => {
  const { repoRoot, repositoryCommit } = await makeRepository("one\ntwo");
  await writeFile(path.join(repoRoot, "index.ts"), "one\ntwo\nthree\nfour\nfive\nsix");

  const errors = await validateRepositoryAssessment(
    {
      repositoryCommit,
      results: [
        {
          claimId: "decision-1",
          status: "supported",
          summary: "Claims a dirty line.",
          facts: [
            {
              id: "fact-1",
              statement: "Line five exists only in the worktree.",
              path: "index.ts",
              startLine: 5,
              endLine: 5,
              verified: true,
            },
          ],
        },
      ],
    },
    record,
    repoRoot,
  );

  assert.deepEqual(errors, ["fact fact-1 has invalid line range 5-5"]);
});
