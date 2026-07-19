#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { buildRunProvenance } from "./lib/run-provenance.mjs";

const args = process.argv.slice(2);
function valueAfter(flag) {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}

try {
  const inputHashPath = valueAfter("--input-hash");
  const assessmentPath = valueAfter("--assessment");
  const outputPath = valueAfter("--output");
  if (!inputHashPath || !assessmentPath || !outputPath) {
    throw new Error("--input-hash, --assessment, and --output are required");
  }
  const inputHash = (await readFile(path.resolve(inputHashPath), "utf8")).trim();
  const assessment = JSON.parse(await readFile(path.resolve(assessmentPath), "utf8"));
  const provenance = buildRunProvenance({
    mode: "live",
    repositoryCommit: assessment.repositoryCommit,
    inputHash,
  });
  await writeFile(path.resolve(outputPath), `${JSON.stringify(provenance, null, 2)}\n`, "utf8");
  console.log(path.resolve(outputPath));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
