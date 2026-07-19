import { createHash } from "node:crypto";
import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { execFile as execFileCallback } from "node:child_process";
import { createReadStream } from "node:fs";
import { extname, join, resolve } from "node:path";
import { promisify } from "node:util";

import { selectFrameTimes } from "./frame-selection.mjs";
import { findWhisperModel } from "./whisper-model.mjs";
import { parseWhisperTranscript } from "./whisper-parser.mjs";

const execFile = promisify(execFileCallback);
const MAX_DURATION_MS = 300_000;

function command(file, args) {
  return execFile(file, args, { maxBuffer: 10 * 1024 * 1024 });
}

function formatFrameTime(timeMs) {
  return (timeMs / 1_000).toFixed(3);
}

function assertVideoPath(videoPath) {
  if (![".mp4", ".mov"].includes(extname(videoPath).toLowerCase())) {
    throw new Error("Session video must be an MP4 or MOV file");
  }
}

function assertBoardPaths(boardPaths) {
  for (const boardPath of boardPaths) {
    if (![".jpg", ".jpeg", ".png"].includes(extname(boardPath).toLowerCase())) {
      throw new Error("Board photos must be JPEG or PNG files");
    }
  }
}

function numericDimension(value, label) {
  const dimension = Number(value);
  if (!Number.isInteger(dimension) || dimension < 1) {
    throw new Error(`ffprobe did not return a valid ${label}`);
  }
  return dimension;
}

async function probeMedia(mediaPath, runCommand) {
  const { stdout } = await runCommand("ffprobe", [
    "-v", "error", "-print_format", "json", "-show_format", "-show_streams", mediaPath,
  ]);
  let probe;
  try {
    probe = JSON.parse(stdout);
  } catch {
    throw new Error(`ffprobe returned invalid JSON for ${mediaPath}`);
  }
  const video = probe.streams?.find((stream) => stream.codec_type === "video");
  return {
    durationMs: Math.round(Number(probe.format?.duration) * 1_000),
    width: numericDimension(video?.width, "video width"),
    height: numericDimension(video?.height, "video height"),
  };
}

async function fileHash(inputPath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(inputPath)) {
    hash.update(chunk);
  }
  return hash.digest("hex");
}

async function inputHash(paths) {
  const hash = createHash("sha256");
  for (const inputPath of paths) {
    const fileHash = createHash("sha256");
    for await (const chunk of createReadStream(inputPath)) {
      fileHash.update(chunk);
    }
    hash.update(fileHash.digest());
    hash.update("\0");
  }
  return hash.digest("hex");
}

async function loadTranscript({ wavPath, transcriptJsonPath, modelPath, transcriptDir, runCommand }) {
  const transcriptPath = join(transcriptDir, "whisper.json");
  if (transcriptJsonPath) {
    await copyFile(transcriptJsonPath, transcriptPath);
  } else {
    if (!modelPath) throw new Error("Provide --model or set WHISPER_MODEL when --transcript-json is not used");
    const outputPrefix = join(transcriptDir, "whisper");
    await runCommand("whisper-cli", ["-m", modelPath, "-f", wavPath, "-oj", "-of", outputPrefix]);
  }
  return parseWhisperTranscript(JSON.parse(await readFile(transcriptPath, "utf8")));
}

export async function prepareSession({
  videoPath,
  boardPaths = [],
  outputDir,
  transcriptJsonPath,
  modelPath = process.env.WHISPER_MODEL,
  runCommand = command,
}) {
  if (!videoPath) throw new Error("A session video path is required");
  if (!outputDir) throw new Error("An output directory is required");
  if (!Array.isArray(boardPaths) || boardPaths.length > 2) {
    throw new Error("Provide zero to two board photo paths");
  }
  assertVideoPath(videoPath);
  assertBoardPaths(boardPaths);

  const absoluteVideoPath = resolve(videoPath);
  const absoluteBoardPaths = boardPaths.map((boardPath) => resolve(boardPath));
  const absoluteOutputDir = resolve(outputDir);
  const absoluteTranscriptPath = transcriptJsonPath ? resolve(transcriptJsonPath) : undefined;
  await Promise.all([
    access(absoluteVideoPath),
    ...absoluteBoardPaths.map((boardPath) => access(boardPath)),
    ...(absoluteTranscriptPath ? [access(absoluteTranscriptPath)] : []),
  ]);

  const video = await probeMedia(absoluteVideoPath, runCommand);
  if (!Number.isInteger(video.durationMs) || video.durationMs < 1 || video.durationMs > MAX_DURATION_MS) {
    throw new Error("Session video duration must be between 1 and 300 seconds");
  }

  const audioDir = join(absoluteOutputDir, "audio");
  const transcriptDir = join(absoluteOutputDir, "transcript");
  const framesDir = join(absoluteOutputDir, "frames");
  const boardsDir = join(absoluteOutputDir, "boards");
  await Promise.all([audioDir, transcriptDir, framesDir, boardsDir].map((directory) => mkdir(directory, { recursive: true })));

  const wavPath = join(audioDir, "session.wav");
  await runCommand("ffmpeg", ["-y", "-i", absoluteVideoPath, "-vn", "-ar", "16000", "-ac", "1", wavPath]);
  const selectedModelPath = modelPath ?? findWhisperModel();
  const transcript = await loadTranscript({
    wavPath,
    transcriptJsonPath: absoluteTranscriptPath,
    modelPath: selectedModelPath,
    transcriptDir,
    runCommand,
  });
  const frameTimes = selectFrameTimes({ durationMs: video.durationMs, transcript });

  const frameEvidence = [];
  for (const [index, timeMs] of frameTimes.entries()) {
    const id = `frame-${String(index + 1).padStart(3, "0")}`;
    const path = join(framesDir, `${id}.jpg`);
    await runCommand("ffmpeg", ["-y", "-ss", formatFrameTime(timeMs), "-i", absoluteVideoPath, "-frames:v", "1", path]);
    frameEvidence.push({
      id,
      type: "frame",
      timeMs,
      path,
      width: video.width,
      height: video.height,
      sha256: await fileHash(path),
    });
  }

  const boardEvidence = [];
  for (const [index, boardPath] of absoluteBoardPaths.entries()) {
    const id = `board-photo-${String(index + 1).padStart(3, "0")}`;
    const extension = extname(boardPath) || ".jpg";
    const path = join(boardsDir, `board-${String(index + 1).padStart(3, "0")}${extension}`);
    const dimensions = await probeMedia(boardPath, runCommand);
    await copyFile(boardPath, path);
    boardEvidence.push({
      id,
      type: "board-photo",
      path,
      width: dimensions.width,
      height: dimensions.height,
      sha256: await fileHash(path),
    });
  }

  const hash = await inputHash([absoluteVideoPath, ...absoluteBoardPaths, ...(absoluteTranscriptPath ? [absoluteTranscriptPath] : [])]);
  const bundle = {
    schemaVersion: "1.0.0",
    session: { id: `session-${hash.slice(0, 12)}`, durationMs: video.durationMs, videoPath: absoluteVideoPath },
    evidence: [...transcript, ...frameEvidence, ...boardEvidence],
  };
  await writeFile(join(absoluteOutputDir, "session-bundle.json"), `${JSON.stringify(bundle, null, 2)}\n`);
  await writeFile(join(absoluteOutputDir, "input.sha256"), `${hash}\n`);
  return bundle;
}
