import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { prepareSession } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/session-preparer.mjs";
import { parsePrepareSessionArgs } from "../plugins/recover-design-record/skills/recover-design-record/scripts/prepare-session.mjs";

async function fixtureDirectory() {
  const root = await mkdtemp(join(tmpdir(), "recover-design-record-"));
  await mkdir(join(root, "output"));
  await writeFile(join(root, "session.mp4"), "video-bytes");
  await writeFile(join(root, "board.jpg"), "board-bytes");
  await writeFile(
    join(root, "transcript.json"),
    JSON.stringify({
      transcription: [
        { offsets: { from: 10_000, to: 12_000 }, text: "Move this behind the queue." },
      ],
    }),
  );
  return root;
}

test("prepares a versioned local evidence bundle using transcript-json bypass", async () => {
  const root = await fixtureDirectory();
  const calls = [];
  const runCommand = async (file, args) => {
    calls.push({ file, args });
    if (file === "ffprobe") {
      const target = args.at(-1);
      return {
        stdout: JSON.stringify({
          format: { duration: target.endsWith("session.mp4") ? "65.2" : "0" },
          streams: [{ codec_type: "video", width: target.endsWith("session.mp4") ? 1920 : 2400, height: target.endsWith("session.mp4") ? 1080 : 1600 }],
        }),
      };
    }
    if (file === "ffmpeg") await writeFile(args.at(-1), "generated-media");
    return { stdout: "" };
  };

  const bundle = await prepareSession({
    videoPath: join(root, "session.mp4"),
    boardPaths: [join(root, "board.jpg")],
    outputDir: join(root, "output"),
    transcriptJsonPath: join(root, "transcript.json"),
    modelPath: "models/ggml-base.en.bin",
    runCommand,
  });

  assert.equal(bundle.schemaVersion, "1.0.0");
  assert.equal(bundle.session.durationMs, 65_200);
  assert.equal(bundle.session.videoPath, join(root, "session.mp4"));
  assert.deepEqual(
    bundle.evidence.map(({ id, type, timeMs }) => ({ id, type, timeMs })),
    [
      { id: "transcript-001", type: "transcript", timeMs: undefined },
      { id: "frame-001", type: "frame", timeMs: 0 },
      { id: "frame-002", type: "frame", timeMs: 10_000 },
      { id: "frame-003", type: "frame", timeMs: 11_000 },
      { id: "frame-004", type: "frame", timeMs: 12_000 },
      { id: "frame-005", type: "frame", timeMs: 30_000 },
      { id: "frame-006", type: "frame", timeMs: 60_000 },
      { id: "frame-007", type: "frame", timeMs: 64_700 },
      { id: "board-photo-001", type: "board-photo", timeMs: undefined },
    ],
  );
  assert.ok(
    bundle.evidence
      .filter((evidence) => evidence.type === "frame" || evidence.type === "board-photo")
      .every((evidence) => /^[a-f0-9]{64}$/.test(evidence.sha256)),
  );
  assert.equal((await readFile(join(root, "output", "boards", "board-001.jpg"), "utf8")), "board-bytes");
  assert.match(await readFile(join(root, "output", "input.sha256"), "utf8"), /^[a-f0-9]{64}\n$/);
  assert.deepEqual(JSON.parse(await readFile(join(root, "output", "session-bundle.json"), "utf8")), bundle);
  assert.equal(calls.some(({ file }) => file === "whisper-cli"), false);
  assert.deepEqual(
    calls.filter(({ file }) => file === "ffmpeg").map(({ args }) => args.at(-1)),
    [
      join(root, "output", "audio", "session.wav"),
      join(root, "output", "frames", "frame-001.jpg"),
      join(root, "output", "frames", "frame-002.jpg"),
      join(root, "output", "frames", "frame-003.jpg"),
      join(root, "output", "frames", "frame-004.jpg"),
      join(root, "output", "frames", "frame-005.jpg"),
      join(root, "output", "frames", "frame-006.jpg"),
      join(root, "output", "frames", "frame-007.jpg"),
    ],
  );
});

test("uses input content rather than absolute paths for the session id", async () => {
  const firstRoot = await fixtureDirectory();
  const secondRoot = await fixtureDirectory();
  const runCommand = async (file, args) => {
    if (file === "ffprobe") {
      return {
        stdout: JSON.stringify({
          format: { duration: "2" },
          streams: [{ codec_type: "video", width: 1280, height: 720 }],
        }),
      };
    }
    if (file === "ffmpeg") await writeFile(args.at(-1), "generated-media");
    return { stdout: "" };
  };

  const first = await prepareSession({
    videoPath: join(firstRoot, "session.mp4"),
    outputDir: join(firstRoot, "output"),
    transcriptJsonPath: join(firstRoot, "transcript.json"),
    runCommand,
  });
  const second = await prepareSession({
    videoPath: join(secondRoot, "session.mp4"),
    outputDir: join(secondRoot, "output"),
    transcriptJsonPath: join(secondRoot, "transcript.json"),
    runCommand,
  });

  assert.equal(first.session.id, second.session.id);
});

test("rejects unsupported video input, excessive duration, and too many board photos", async () => {
  const root = await fixtureDirectory();
  const base = {
    outputDir: join(root, "output"),
    runCommand: async () => ({ stdout: JSON.stringify({ format: { duration: "301" }, streams: [{ codec_type: "video", width: 1, height: 1 }] }) }),
  };

  await assert.rejects(() => prepareSession({ ...base, videoPath: join(root, "session.avi") }), /MP4 or MOV/);
  await assert.rejects(
    () => prepareSession({ ...base, videoPath: join(root, "session.mp4"), boardPaths: ["board.gif"] }),
    /JPEG or PNG/,
  );
  await assert.rejects(() => prepareSession({ ...base, videoPath: join(root, "session.mp4") }), /300 seconds/);
  await assert.rejects(() => prepareSession({ ...base, videoPath: join(root, "session.mp4"), boardPaths: ["a", "b", "c"] }), /zero to two/);
});

test("parses repeated board paths and local transcript options", () => {
  assert.deepEqual(
    parsePrepareSessionArgs([
      "session.mov",
      "--board", "first.jpg",
      "--board", "second.png",
      "--model", "models/base.bin",
      "--transcript-json", "transcript.json",
      "--output", "run-output",
    ]),
    {
      videoPath: "session.mov",
      boardPaths: ["first.jpg", "second.png"],
      modelPath: "models/base.bin",
      transcriptJsonPath: "transcript.json",
      outputDir: "run-output",
    },
  );
});

test("runs whisper-cli with the selected model when transcript bypass is absent", async () => {
  const root = await fixtureDirectory();
  const calls = [];
  const runCommand = async (file, args) => {
    calls.push({ file, args });
    if (file === "ffprobe") {
      return { stdout: JSON.stringify({ format: { duration: "2" }, streams: [{ codec_type: "video", width: 1280, height: 720 }] }) };
    }
    if (file === "whisper-cli") {
      const outputPrefix = args[args.indexOf("-of") + 1];
      await writeFile(`${outputPrefix}.json`, JSON.stringify({ transcription: [] }));
    }
    if (file === "ffmpeg") await writeFile(args.at(-1), "generated-media");
    return { stdout: "" };
  };

  await prepareSession({
    videoPath: join(root, "session.mp4"),
    outputDir: join(root, "output"),
    modelPath: "models/ggml-small.en.bin",
    runCommand,
  });

  assert.deepEqual(calls.find(({ file }) => file === "whisper-cli"), {
    file: "whisper-cli",
    args: [
      "-m", "models/ggml-small.en.bin",
      "-f", join(root, "output", "audio", "session.wav"),
      "-oj",
      "-of", join(root, "output", "transcript", "whisper"),
    ],
  });
});
