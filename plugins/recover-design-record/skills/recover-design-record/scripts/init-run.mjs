#!/usr/bin/env node

import path from "node:path";

import { ensurePrivateRunDirectory } from "./lib/private-run-directory.mjs";

const args = process.argv.slice(2);
const index = args.indexOf("--repo");
const repoRoot = path.resolve(index === -1 ? process.cwd() : args[index + 1]);

try {
  const { runsPath } = await ensurePrivateRunDirectory({ repoRoot });
  console.log(runsPath);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
