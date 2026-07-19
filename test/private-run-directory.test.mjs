import assert from "node:assert/strict";
import { execFile as execFileCallback } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import test from "node:test";

import { ensurePrivateRunDirectory } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/private-run-directory.mjs";

const execFile = promisify(execFileCallback);

test("keeps private run artifacts out of Git status without changing tracked files", async () => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-private-"));
  await execFile("git", ["init", repoRoot]);

  const first = await ensurePrivateRunDirectory({ repoRoot });
  await ensurePrivateRunDirectory({ repoRoot });
  await writeFile(path.join(first.runsPath, "state.json"), "{}\n");

  const exclude = await readFile(first.excludePath, "utf8");
  assert.equal(exclude.match(/^\.design-record\/$/gm)?.length, 1);
  const { stdout } = await execFile(
    "git",
    ["-C", repoRoot, "status", "--porcelain=v1", "--untracked-files=all"],
    { encoding: "utf8" },
  );
  assert.equal(stdout, "");
});
