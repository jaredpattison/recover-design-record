import assert from "node:assert/strict";
import { chmod, mkdtemp, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { computeChangeHash, parsePorcelainPaths, publishDocumentation } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/publisher.mjs";

test("change hash binds file content and mode", async () => {
  const repoRoot = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-hash-"));
  await mkdir(path.join(repoRoot, "docs"));
  const documentPath = path.join(repoRoot, "docs", "record.md");
  await writeFile(documentPath, "approved\n", { mode: 0o644 });
  const first = await computeChangeHash(repoRoot, ["docs/record.md"]);
  await chmod(documentPath, 0o755);
  const second = await computeChangeHash(repoRoot, ["docs/record.md"]);
  assert.notEqual(first, second);
});

test("parses NUL-delimited Git status paths", () => {
  assert.deepEqual(
    parsePorcelainPaths("?? docs/adr/0002.md\0 M docs/architecture/flow.mmd\0"),
    ["docs/adr/0002.md", "docs/architecture/flow.mmd"],
  );
});

test("refuses publication before explicit approval", async () => {
  const calls = [];
  const runCommand = async (command, args) => {
    calls.push([command, args]);
    if (args.includes("status")) return { stdout: "?? docs/adr/0002.md\0" };
    return { stdout: "" };
  };

  await assert.rejects(
    () =>
      publishDocumentation({
        repoRoot: "/repo",
        state: { semanticApprovedAt: null, publicationApprovedAt: null },
        title: "ADR",
        body: "Body",
        runCommand,
        calculateChangeHash: async () => "hash-1",
      }),
    /semantic approval missing/,
  );
  assert.equal(calls.length, 1);
});

test("refuses publication when approved documentation changed", async () => {
  const runCommand = async (_command, args) => ({
    stdout: args.includes("status") ? "?? docs/adr/0002.md\0" : "",
  });

  await assert.rejects(
    () =>
      publishDocumentation({
        repoRoot: "/repo",
        state: {
          semanticApprovedAt: "2026-07-18T12:00:00.000Z",
          publicationApprovedAt: "2026-07-18T12:05:00.000Z",
          approvedChangeHash: "approved-hash",
        },
        title: "ADR",
        body: "Body",
        runCommand,
        calculateChangeHash: async () => "changed-hash",
      }),
    /documentation changed after publication approval/,
  );
});

test("refuses a PR title changed after publication approval", async () => {
  const runCommand = async (_command, args) => {
    if (args.includes("status")) return { stdout: "?? docs/adr/0002.md\0" };
    if (args.includes("get-url")) return { stdout: "git@github.com:demo/repo.git\n" };
    return { stdout: "" };
  };

  await assert.rejects(
    () =>
      publishDocumentation({
        repoRoot: "/repo",
        state: {
          semanticApprovedAt: "2026-07-18T12:00:00.000Z",
          publicationApprovedAt: "2026-07-18T12:05:00.000Z",
          approvedRemote: "git@github.com:demo/repo.git",
          approvedTitle: "ADR: approved title",
          approvedChangeHash: "hash-1",
          baseBranch: "main",
          branch: "recover-design-record/image-pipeline",
        },
        title: "ADR: changed title",
        body: "Body",
        runCommand,
        calculateChangeHash: async () => "hash-1",
      }),
    /PR title does not match publication approval/,
  );
});

test("refuses publication from a different commit than the approved base", async () => {
  const runCommand = async (_command, args) => {
    if (args.includes("status")) return { stdout: "?? docs/adr/0002.md\0" };
    if (args.includes("get-url")) return { stdout: "git@github.com:demo/repo.git\n" };
    if (args.includes("rev-parse")) return { stdout: "changed-head\n" };
    return { stdout: "" };
  };

  await assert.rejects(
    () =>
      publishDocumentation({
        repoRoot: "/repo",
        state: {
          semanticApprovedAt: "2026-07-18T12:00:00.000Z",
          publicationApprovedAt: "2026-07-18T12:05:00.000Z",
          approvedRemote: "git@github.com:demo/repo.git",
          approvedTitle: "ADR",
          approvedHead: "approved-head",
          approvedChangeHash: "hash-1",
          baseBranch: "main",
          branch: "recover-design-record/image-pipeline",
        },
        title: "ADR",
        body: "Body",
        runCommand,
        calculateChangeHash: async () => "hash-1",
      }),
    /HEAD does not match publication approval/,
  );
});

test("refuses publication without GitHub write permission before local mutation", async () => {
  const calls = [];
  const runCommand = async (command, args) => {
    calls.push([command, args]);
    if (args.includes("status")) return { stdout: "?? docs/adr/0002.md\0" };
    if (args.includes("get-url")) return { stdout: "git@github.com:demo/repo.git\n" };
    if (args.includes("rev-parse")) return { stdout: "approved-head\n" };
    if (command === "gh" && args[0] === "repo") return { stdout: "READ\n" };
    return { stdout: "" };
  };

  await assert.rejects(
    () =>
      publishDocumentation({
        repoRoot: "/repo",
        state: {
          semanticApprovedAt: "2026-07-18T12:00:00.000Z",
          publicationApprovedAt: "2026-07-18T12:05:00.000Z",
          approvedRemote: "git@github.com:demo/repo.git",
          approvedTitle: "ADR",
          approvedHead: "approved-head",
          approvedChangeHash: "hash-1",
          baseBranch: "main",
          branch: "recover-design-record/image-pipeline",
        },
        title: "ADR",
        body: "Body",
        runCommand,
        calculateChangeHash: async () => "hash-1",
      }),
    /GitHub write permission is required/,
  );
  assert.ok(
    calls.some(
      ([command, args]) =>
        command === "gh" &&
        args[0] === "repo" &&
        args[1] === "view" &&
        args[2] === "git@github.com:demo/repo.git",
    ),
    "permission check must target the approved remote explicitly",
  );
  assert.equal(
    calls.some(([command, args]) => command === "git" && args.includes("switch")),
    false,
  );
});

test("publishes approved documentation through Git and gh", async () => {
  const calls = [];
  const runCommand = async (command, args) => {
    calls.push([command, args]);
    if (args.includes("status")) return { stdout: "?? docs/adr/0002.md\0" };
    if (args.includes("get-url")) return { stdout: "git@github.com:demo/repo.git\n" };
    if (args.includes("rev-parse")) return { stdout: "approved-head\n" };
    if (command === "gh" && args[0] === "repo") return { stdout: "WRITE\n" };
    if (command === "gh") return { stdout: "https://github.com/demo/repo/pull/2\n" };
    return { stdout: "" };
  };

  const result = await publishDocumentation({
    repoRoot: "/repo",
    state: {
      semanticApprovedAt: "2026-07-18T12:00:00.000Z",
      publicationApprovedAt: "2026-07-18T12:05:00.000Z",
      approvedRemote: "git@github.com:demo/repo.git",
      approvedTitle: "ADR: process images asynchronously",
      approvedHead: "approved-head",
      approvedChangeHash: "hash-1",
      baseBranch: "main",
      branch: "recover-design-record/image-pipeline",
    },
    title: "ADR: process images asynchronously",
    body: "Evidence-backed design record.",
    runCommand,
    calculateChangeHash: async () => "hash-1",
  });

  assert.equal(result.url, "https://github.com/demo/repo/pull/2");
  assert.ok(calls.some(([command, args]) => command === "git" && args.includes("push")));
  assert.ok(
    calls.some(
      ([command, args]) =>
        command === "git" && args.includes("commit") && args.includes("core.hooksPath=/dev/null"),
    ),
    "publication commit must not execute repository hooks",
  );
  assert.ok(calls.some(([command, args]) => command === "gh" && args.includes("create")));
});
