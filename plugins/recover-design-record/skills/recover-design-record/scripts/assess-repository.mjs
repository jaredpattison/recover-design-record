#!/usr/bin/env node

import { execFile as execFileCallback } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { runRepositoryAssessment } from "./lib/repository-assessment-runner.mjs";
import {
  createRepositorySnapshot,
  removeRepositorySnapshot,
} from "./lib/repository-snapshot.mjs";

const execFile = promisify(execFileCallback);
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);

function valueAfter(flag) {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}

const recordPath = valueAfter("--record");
const outputPath = valueAfter("--output");
const repoRoot = path.resolve(valueAfter("--repo") ?? process.cwd());
if (!recordPath || !outputPath) {
  console.error("Usage: assess-repository.mjs --record <reviewed-design-record.json> --output <repository-assessment.json> [--repo <path>]");
  process.exit(1);
}

const record = JSON.parse(await readFile(path.resolve(recordPath), "utf8"));
const { stdout } = await execFile("git", ["-C", repoRoot, "rev-parse", "HEAD"], {
  encoding: "utf8",
});
const repositoryCommit = stdout.trim();
const schemaPath = path.resolve(
  scriptDir,
  "..",
  "schemas",
  "repository-assessment.schema.json",
);

console.log(`[live] Checking repository at ${repositoryCommit.slice(0, 12)}…`);
const analysisRoot = await createRepositorySnapshot({ repoRoot, repositoryCommit });
try {
  await runRepositoryAssessment({
    record,
    repositoryCommit,
    repoRoot,
    analysisRoot,
    schemaPath,
    outputPath: path.resolve(outputPath),
  });
  console.log(`[validated] ${path.resolve(outputPath)}`);
} finally {
  await removeRepositorySnapshot(analysisRoot);
}
