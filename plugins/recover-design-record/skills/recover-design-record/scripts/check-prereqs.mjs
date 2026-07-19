#!/usr/bin/env node

import { execFileSync } from "node:child_process";

import { parseVersion, versionAtLeast } from "./lib/prerequisites.mjs";
import { findWhisperModel } from "./lib/whisper-model.mjs";

const MINIMUM_CODEX = [0, 144, 6];
const errors = [];
const replayMode = process.argv.includes("--replay");
const transcriptBypass = process.argv.includes("--transcript-json");
let selectedWhisperModel;

function run(command, args = []) {
  return execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function checkCommand(command, args = ["--version"]) {
  try {
    return run(command, args);
  } catch {
    errors.push(`${command} unavailable`);
    return null;
  }
}

if (process.platform !== "darwin") {
  errors.push(`unsupported platform ${process.platform}; MVP supports macOS`);
}

const nodeVersion = parseVersion(process.version);
if (!versionAtLeast(nodeVersion, [22, 0, 0])) {
  errors.push(`Node.js 22+ required; found ${process.version}`);
}

checkCommand("git");
if (!replayMode) {
  checkCommand("gh");
  checkCommand("ffmpeg", ["-version"]);
  if (!transcriptBypass) {
    checkCommand("whisper-cli", ["--version"]);
    selectedWhisperModel = findWhisperModel({ explicitPath: process.env.WHISPER_MODEL });
    if (!selectedWhisperModel) {
      errors.push(
        process.env.WHISPER_MODEL
          ? `WHISPER_MODEL is not a readable file: ${process.env.WHISPER_MODEL}`
          : "No whisper.cpp model found; set WHISPER_MODEL or install one under ~/.cache/whisper.cpp",
      );
    }
  }
}
const codexOutput = checkCommand("codex");
if (codexOutput && !versionAtLeast(parseVersion(codexOutput), MINIMUM_CODEX)) {
  errors.push(`Codex 0.144.6+ required; found ${codexOutput}`);
}

try {
  run("git", ["rev-parse", "--is-inside-work-tree"]);
} catch {
  errors.push("current directory is not a Git repository");
}

try {
  run("codex", ["login", "status"]);
} catch {
  errors.push("Codex is not logged in; run codex login");
}

if (!replayMode) {
  try {
    run("gh", ["auth", "status"]);
  } catch {
    errors.push("GitHub CLI is not logged in; run gh auth login");
  }
}

if (errors.length > 0) {
  console.error("Prerequisite check failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  const message = replayMode
    ? "Replay prerequisites ready: macOS, Node, Codex, Git."
    : transcriptBypass
      ? "Prerequisites ready: macOS, Node, Codex, Git, GitHub CLI, FFmpeg, transcript bypass."
      : `Prerequisites ready: macOS, Node, Codex, Git, GitHub CLI, FFmpeg, whisper.cpp (${selectedWhisperModel}).`;
  console.log(message);
}
