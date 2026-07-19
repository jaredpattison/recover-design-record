import assert from "node:assert/strict";
import { execFile as execFileCallback } from "node:child_process";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import test from "node:test";

import {
  computeChangeHash,
  publishDocumentation,
} from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/publisher.mjs";

const execFile = promisify(execFileCallback);

async function git(...args) {
  return execFile("git", args, { encoding: "utf8" });
}

test("publishes only approved documentation to a real Git remote", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-publish-"));
  const repoRoot = path.join(root, "repo");
  const remoteRoot = path.join(root, "remote.git");
  await mkdir(repoRoot);
  await git("init", "-b", "main", repoRoot);
  await git("-C", repoRoot, "config", "user.name", "Test Author");
  await git("-C", repoRoot, "config", "user.email", "test@example.com");
  await writeFile(path.join(repoRoot, "README.md"), "fixture\n");
  await git("-C", repoRoot, "add", "README.md");
  await git("-C", repoRoot, "commit", "-m", "fixture");
  await git("init", "--bare", remoteRoot);
  await git("-C", repoRoot, "remote", "add", "origin", remoteRoot);
  await git("-C", repoRoot, "push", "-u", "origin", "main");

  await mkdir(path.join(repoRoot, "docs", "adr"), { recursive: true });
  await writeFile(path.join(repoRoot, "docs", "adr", "0002.md"), "# Approved ADR\n");
  const changedPaths = ["docs/adr/0002.md"];
  const title = "ADR: approved design record";
  const { stdout: approvedHead } = await git("-C", repoRoot, "rev-parse", "HEAD");
  const state = {
    semanticApprovedAt: "2026-07-18T12:00:00.000Z",
    publicationApprovedAt: "2026-07-18T12:05:00.000Z",
    approvedRemote: remoteRoot,
    approvedTitle: title,
    approvedHead: approvedHead.trim(),
    approvedChangeHash: await computeChangeHash(repoRoot, changedPaths),
    baseBranch: "main",
    branch: "recover-design-record/integration",
  };
  const runCommand = async (command, args, options) => {
    if (command === "gh" && args[0] === "repo") {
      return { stdout: "WRITE\n", stderr: "" };
    }
    if (command === "gh") return { stdout: "https://github.test/pull/1\n", stderr: "" };
    return execFile(command, args, { encoding: "utf8", ...options });
  };

  const result = await publishDocumentation({
    repoRoot,
    state,
    title,
    body: "Evidence-backed design record.",
    runCommand,
  });

  assert.equal(result.url, "https://github.test/pull/1");
  const published = await git(
    "--git-dir",
    remoteRoot,
    "diff-tree",
    "--no-commit-id",
    "--name-only",
    "-r",
    "recover-design-record/integration",
  );
  assert.equal(published.stdout.trim(), "docs/adr/0002.md");
});
