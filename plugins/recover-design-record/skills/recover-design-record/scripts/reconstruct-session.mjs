#!/usr/bin/env node

import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { runReconstruction } from "./lib/reconstruction-runner.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);

function valueAfter(flag) {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}

const bundlePath = valueAfter("--bundle");
const outputPath = valueAfter("--output");
if (!bundlePath || !outputPath) {
  console.error("Usage: reconstruct-session.mjs --bundle <session-bundle.json> --output <session-reconstruction.json>");
  process.exit(1);
}

const bundle = JSON.parse(await readFile(path.resolve(bundlePath), "utf8"));
const schemaPath = path.resolve(
  scriptDir,
  "..",
  "schemas",
  "session-reconstruction.schema.json",
);
const workDir = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-reconstruction-"));

try {
  console.log("[live] Reconstructing session with GPT-5.6 Terra…");
  await runReconstruction({
    bundle,
    schemaPath,
    outputPath: path.resolve(outputPath),
    workDir,
  });
  console.log(`[validated] ${path.resolve(outputPath)}`);
} finally {
  await rm(workDir, { recursive: true, force: true });
}
