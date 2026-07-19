#!/usr/bin/env node

import { execFile as execFileCallback } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { validatePublication } from "./lib/publication-guard.mjs";
import { computeChangeHash, parsePorcelainPaths } from "./lib/publisher.mjs";

const execFile = promisify(execFileCallback);
const args = process.argv.slice(2);
function valueAfter(flag) {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}

try {
  const repoRoot = path.resolve(valueAfter("--repo") ?? process.cwd());
  const recordPath = valueAfter("--record");
  const statePath = valueAfter("--state");
  const approvedRemote = valueAfter("--remote");
  const baseBranch = valueAfter("--base");
  const branch = valueAfter("--branch");
  const approvedTitle = valueAfter("--title");
  if (!recordPath || !statePath || !approvedRemote || !baseBranch || !branch || !approvedTitle) {
    throw new Error("--record, --state, --remote, --base, --branch, and --title are required");
  }
  const record = JSON.parse(await readFile(path.resolve(recordPath), "utf8"));
  if (!record.semanticApprovedAt) throw new Error("semantic approval missing from reviewed record");
  const [{ stdout }, { stdout: currentRemote }, { stdout: currentHead }] = await Promise.all([
    execFile(
      "git",
      ["-C", repoRoot, "status", "--porcelain=v1", "-z", "--untracked-files=all"],
      { encoding: "utf8" },
    ),
    execFile("git", ["-C", repoRoot, "remote", "get-url", "origin"], {
      encoding: "utf8",
    }),
    execFile("git", ["-C", repoRoot, "rev-parse", "HEAD"], { encoding: "utf8" }),
  ]);
  if (currentRemote.trim() !== approvedRemote) {
    throw new Error(`origin remote does not match approval request: ${currentRemote.trim()}`);
  }
  const changedPaths = parsePorcelainPaths(stdout);
  const validationErrors = validatePublication({
    semanticApprovedAt: record.semanticApprovedAt,
    publicationApprovedAt: new Date().toISOString(),
    changedPaths,
  });
  if (changedPaths.length === 0) validationErrors.push("publication has no changes");
  if (validationErrors.length > 0) throw new Error(validationErrors.join("\n"));
  const approvedChangeHash = await computeChangeHash(repoRoot, changedPaths);
  const state = {
    semanticApprovedAt: record.semanticApprovedAt,
    publicationApprovedAt: new Date().toISOString(),
    approvedRemote,
    approvedTitle,
    approvedHead: currentHead.trim(),
    approvedChangeHash,
    baseBranch,
    branch,
    changedPaths,
  };
  await writeFile(path.resolve(statePath), `${JSON.stringify(state, null, 2)}\n`, "utf8");
  console.log(`Publication approval recorded for ${changedPaths.length} documentation file(s).`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
