import { execFile as execFileCallback } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { validatePublication } from "./publication-guard.mjs";

const execFile = promisify(execFileCallback);
const WRITE_PERMISSIONS = new Set(["ADMIN", "MAINTAIN", "WRITE"]);

function command(file, args, options = {}) {
  return execFile(file, args, { encoding: "utf8", ...options });
}

export function parsePorcelainPaths(output) {
  const entries = output.split("\0").filter(Boolean);
  const paths = [];
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const status = entry.slice(0, 2);
    paths.push(entry.slice(3));
    if (status.includes("R") || status.includes("C")) index += 1;
  }
  return paths;
}

export async function computeChangeHash(repoRoot, changedPaths) {
  const hash = createHash("sha256");
  for (const relativePath of [...changedPaths].sort()) {
    const filePath = path.resolve(repoRoot, relativePath);
    const stats = await lstat(filePath);
    if (!stats.isFile()) throw new Error(`publication path is not a regular file: ${relativePath}`);
    hash.update(relativePath);
    hash.update("\0");
    hash.update(stats.mode & 0o111 ? "100755" : "100644");
    hash.update("\0");
    hash.update(await readFile(filePath));
    hash.update("\0");
  }
  return hash.digest("hex");
}

async function assertGitHubWritePermission(runCommand, repoRoot, approvedRemote) {
  let permission;
  try {
    const result = await runCommand(
      "gh",
      [
        "repo",
        "view",
        approvedRemote,
        "--json",
        "viewerPermission",
        "--jq",
        ".viewerPermission",
      ],
      { cwd: repoRoot },
    );
    permission = result.stdout.trim().toUpperCase();
  } catch {
    throw new Error("GitHub write permission is required; stop at the validated diff/patch");
  }
  if (!WRITE_PERMISSIONS.has(permission)) {
    throw new Error(
      `GitHub write permission is required; found ${permission || "unknown"}. Stop at the validated diff/patch`,
    );
  }
}

export async function publishDocumentation({
  repoRoot,
  state,
  title,
  body,
  runCommand = command,
  calculateChangeHash = computeChangeHash,
}) {
  const status = await runCommand(
    "git",
    ["-C", repoRoot, "status", "--porcelain=v1", "-z", "--untracked-files=all"],
  );
  const changedPaths = parsePorcelainPaths(status.stdout);
  const errors = validatePublication({
    semanticApprovedAt: state.semanticApprovedAt,
    publicationApprovedAt: state.publicationApprovedAt,
    changedPaths,
  });
  if (changedPaths.length === 0) errors.push("publication has no changes");
  if (errors.length > 0) throw new Error(errors.join("\n"));

  const changeHash = await calculateChangeHash(repoRoot, changedPaths);
  if (!state.approvedChangeHash || state.approvedChangeHash !== changeHash) {
    throw new Error("documentation changed after publication approval");
  }
  if (!state.approvedTitle || state.approvedTitle !== title) {
    throw new Error("PR title does not match publication approval");
  }

  const [remote, head] = await Promise.all([
    runCommand("git", ["-C", repoRoot, "remote", "get-url", "origin"]),
    runCommand("git", ["-C", repoRoot, "rev-parse", "HEAD"]),
  ]);
  if (remote.stdout.trim() !== state.approvedRemote) {
    throw new Error(`origin remote does not match publication approval: ${remote.stdout.trim()}`);
  }
  if (!state.approvedHead || head.stdout.trim() !== state.approvedHead) {
    throw new Error(`HEAD does not match publication approval: ${head.stdout.trim()}`);
  }
  if (!state.branch || !state.baseBranch) {
    throw new Error("approved branch and base branch are required");
  }

  await assertGitHubWritePermission(runCommand, repoRoot, state.approvedRemote);

  await runCommand("git", [
    "-C",
    repoRoot,
    "-c",
    "core.hooksPath=/dev/null",
    "switch",
    "-c",
    state.branch,
  ]);
  await runCommand("git", ["-C", repoRoot, "add", "--", ...changedPaths]);
  await runCommand("git", [
    "-C",
    repoRoot,
    "-c",
    "core.hooksPath=/dev/null",
    "commit",
    "-m",
    title,
  ]);
  await runCommand("git", [
    "-C",
    repoRoot,
    "-c",
    "core.hooksPath=/dev/null",
    "push",
    "-u",
    "origin",
    state.branch,
  ]);
  const pullRequest = await runCommand(
    "gh",
    [
      "pr",
      "create",
      "--title",
      title,
      "--body",
      body,
      "--base",
      state.baseBranch,
      "--head",
      state.branch,
    ],
    { cwd: repoRoot },
  );

  return { url: pullRequest.stdout.trim(), changedPaths };
}
