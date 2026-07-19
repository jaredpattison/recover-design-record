#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";

import { validateReviewedRecord } from "./lib/reviewed-record-validator.mjs";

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
  const bundle = await json("--bundle");
  const reconstruction = await json("--reconstruction");
  const record = await json("--record");
  const errors = validateReviewedRecord(record, reconstruction, bundle);
  if (errors.length > 0) throw new Error(errors.join("\n"));
  console.log("Semantic approval record validated.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
