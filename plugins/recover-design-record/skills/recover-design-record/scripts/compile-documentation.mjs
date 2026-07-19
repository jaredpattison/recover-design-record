#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { compileDocumentation } from "./lib/documentation-compiler.mjs";
import { isDocumentationPath } from "./lib/publication-guard.mjs";

const args = process.argv.slice(2);
function valueAfter(flag) {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}
async function json(flag) {
  const value = valueAfter(flag);
  if (!value) throw new Error(`${flag} is required`);
  return JSON.parse(await readFile(path.resolve(value), "utf8"));
}

try {
  const output = valueAfter("--output");
  const title = valueAfter("--title");
  if (!output || !title) throw new Error("--output and --title are required");
  if (path.isAbsolute(output) || !isDocumentationPath(output)) {
    throw new Error("--output must be a repository-relative documentation path");
  }
  const bundle = await json("--bundle");
  const record = await json("--record");
  const assessment = await json("--assessment");
  const provenance = await json("--provenance");
  const compiled = compileDocumentation({
    title,
    date: valueAfter("--date") ?? new Date().toISOString().slice(0, 10),
    documentPath: output,
    bundle,
    record,
    assessment,
    provenance,
  });
  const outputPath = path.resolve(output);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, compiled.markdown, { encoding: "utf8", flag: "wx" });
  console.log(`Documentation compiled: ${outputPath}`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
