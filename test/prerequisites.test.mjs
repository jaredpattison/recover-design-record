import assert from "node:assert/strict";
import { execFile as execFileCallback } from "node:child_process";
import { chmod, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import test from "node:test";

import { parseVersion, versionAtLeast } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/prerequisites.mjs";

const execFile = promisify(execFileCallback);

test("parses Codex CLI version output", () => {
  assert.deepEqual(parseVersion("codex-cli 0.144.6"), [0, 144, 6]);
});

test("requires Codex 0.144.6 or newer", () => {
  assert.equal(versionAtLeast([0, 144, 5], [0, 144, 6]), false);
  assert.equal(versionAtLeast([0, 144, 6], [0, 144, 6]), true);
  assert.equal(versionAtLeast([0, 145, 0], [0, 144, 6]), true);
});

test("transcript bypass does not require whisper-cli", { skip: process.platform !== "darwin" }, async () => {
  const binDir = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-prereqs-"));
  for (const command of ["git", "gh", "ffmpeg", "codex"]) {
    const commandPath = path.join(binDir, command);
    const output = command === "codex" ? "codex-cli 0.144.6" : `${command} ready`;
    await writeFile(commandPath, `#!/bin/sh\necho '${output}'\n`);
    await chmod(commandPath, 0o755);
  }

  const script = path.resolve(
    "plugins/recover-design-record/skills/recover-design-record/scripts/check-prereqs.mjs",
  );
  const { stdout } = await execFile(process.execPath, [script, "--transcript-json"], {
    cwd: process.cwd(),
    env: { ...process.env, PATH: `${binDir}:/usr/bin:/bin` },
    encoding: "utf8",
  });

  assert.match(stdout, /transcript bypass/);
});
