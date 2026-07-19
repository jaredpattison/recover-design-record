#!/usr/bin/env node

import { fileURLToPath } from "node:url";

import { prepareSession } from "./lib/session-preparer.mjs";

const USAGE = "Usage: prepare-session.mjs <session.mp4|session.mov> --output <directory> [--board <image>] [--board <image>] [--model <whisper-model>] [--transcript-json <whisper.json>]";

export function parsePrepareSessionArgs(argv) {
  const options = { boardPaths: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (!argument.startsWith("--")) {
      if (options.videoPath) throw new Error(USAGE);
      options.videoPath = argument;
      continue;
    }
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`${argument} requires a path\n${USAGE}`);
    index += 1;
    if (argument === "--board") options.boardPaths.push(value);
    else if (argument === "--output") options.outputDir = value;
    else if (argument === "--model") options.modelPath = value;
    else if (argument === "--transcript-json") options.transcriptJsonPath = value;
    else throw new Error(`Unknown option: ${argument}\n${USAGE}`);
  }
  if (!options.videoPath || !options.outputDir) throw new Error(USAGE);
  return options;
}

async function main() {
  const options = parsePrepareSessionArgs(process.argv.slice(2));
  const bundle = await prepareSession(options);
  process.stdout.write(`${JSON.stringify(bundle, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
