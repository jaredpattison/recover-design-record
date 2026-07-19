import assert from "node:assert/strict";
import { execFile as execFileCallback } from "node:child_process";
import { access, lstat, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import test from "node:test";

import { createRepositorySnapshot } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/repository-snapshot.mjs";

const execFile = promisify(execFileCallback);

test("creates an isolated pinned snapshot without dirty or untracked content", async () => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-source-"));
  await execFile("git", ["init", "-b", "main", repoRoot]);
  await execFile("git", ["-C", repoRoot, "config", "user.name", "Test Author"]);
  await execFile("git", ["-C", repoRoot, "config", "user.email", "test@example.com"]);
  await writeFile(path.join(repoRoot, "tracked.txt"), "committed\n");
  await execFile("git", ["-C", repoRoot, "add", "tracked.txt"]);
  await execFile("git", ["-C", repoRoot, "commit", "-m", "fixture"]);
  const { stdout } = await execFile("git", ["-C", repoRoot, "rev-parse", "HEAD"], {
    encoding: "utf8",
  });

  await writeFile(path.join(repoRoot, "tracked.txt"), "dirty\n");
  await writeFile(path.join(repoRoot, "secret.env"), "UNTRACKED_SECRET=yes\n");
  const snapshotRoot = await createRepositorySnapshot({
    repoRoot,
    repositoryCommit: stdout.trim(),
  });

  assert.equal(await readFile(path.join(snapshotRoot, "tracked.txt"), "utf8"), "committed\n");
  await assert.rejects(access(path.join(snapshotRoot, "secret.env")));
  await assert.rejects(lstat(path.join(snapshotRoot, ".git")));
});
