#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";

import { compileDocumentation } from "./lib/documentation-compiler.mjs";
import { validateDocumentationContent } from "./lib/documentation-validator.mjs";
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
  const documentPath = valueAfter("--document");
  const title = valueAfter("--title");
  const date = valueAfter("--date");
  if (!documentPath || !title || !date) {
    throw new Error("--document, --title, and --date are required");
  }
  if (path.isAbsolute(documentPath) || !isDocumentationPath(documentPath)) {
    throw new Error("--document must be a repository-relative documentation path");
  }
  const markdown = await readFile(path.resolve(documentPath), "utf8");
  const bundle = await json("--bundle");
  const record = await json("--record");
  const assessment = await json("--assessment");
  const provenance = await json("--provenance");
  const expected = compileDocumentation({
    title,
    date,
    documentPath,
    bundle,
    record,
    assessment,
    provenance,
  }).markdown;
  const errors = validateDocumentationContent(markdown, expected);
  if (errors.length > 0) throw new Error(errors.join("\n"));
  console.log("Documentation provenance validated.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
