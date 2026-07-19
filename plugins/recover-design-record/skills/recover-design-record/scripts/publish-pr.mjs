#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";

import { publishDocumentation } from "./lib/publisher.mjs";

const args = process.argv.slice(2);
function valueAfter(flag) {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}

try {
  const statePath = valueAfter("--state");
  const title = valueAfter("--title");
  const bodyPath = valueAfter("--body-file");
  if (!statePath || !title || !bodyPath) {
    throw new Error("--state, --title, and --body-file are required");
  }
  const state = JSON.parse(await readFile(path.resolve(statePath), "utf8"));
  const body = await readFile(path.resolve(bodyPath), "utf8");
  const result = await publishDocumentation({
    repoRoot: path.resolve(valueAfter("--repo") ?? process.cwd()),
    state,
    title,
    body,
  });
  console.log(result.url);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
