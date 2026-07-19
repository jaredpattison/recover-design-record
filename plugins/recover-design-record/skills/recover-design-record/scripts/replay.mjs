#!/usr/bin/env node

import path from "node:path";
import { fileURLToPath } from "node:url";

import { runReplay } from "./lib/replay.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const skillDir = path.resolve(scriptDir, "..");
const args = process.argv.slice(2);

function valueAfter(flag) {
  const index = args.indexOf(flag);
  return index === -1 ? undefined : args[index + 1];
}

const fixtureName = valueAfter("--fixture") ?? "image-pipeline";
const repoDir = path.resolve(valueAfter("--repo") ?? process.cwd());
const fixtureDir = path.join(skillDir, "..", "..", "fixtures", fixtureName);

console.log("[saved] Loading prepared reconstruction and repository assessment…");
const result = await runReplay({ fixtureDir, repoDir });
console.log(`[validated] Evidence references and approved-content boundary passed.`);
console.log(`[written] ${result.relativePath}`);
console.log("Replay stops before publication approval. Review the diff before any push or PR.");
