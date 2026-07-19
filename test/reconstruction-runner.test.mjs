import assert from "node:assert/strict";
import test from "node:test";

import { buildReconstructionRequest } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/reconstruction-runner.mjs";

test("builds an isolated GPT-5.6 reconstruction request with ordered image attachments", () => {
  const request = buildReconstructionRequest({
    bundle: {
      schemaVersion: "1.0.0",
      session: { id: "session-1", durationMs: 10_000, videoPath: "/private/session.mp4" },
      evidence: [
        {
          id: "transcript-001",
          type: "transcript",
          startMs: 100,
          endMs: 900,
          speaker: "unknown",
          text: "Move this behind the queue.",
        },
        {
          id: "frame-001",
          type: "frame",
          timeMs: 500,
          path: "/run/frame-001.jpg",
          width: 1920,
          height: 1080,
        },
        {
          id: "board-photo-001",
          type: "board-photo",
          path: "/run/board.jpg",
          width: 2400,
          height: 1600,
        },
      ],
    },
    schemaPath: "/plugin/schema.json",
    outputPath: "/run/reconstruction.json",
    workDir: "/tmp/isolated",
  });

  assert.equal(request.command, "codex");
  assert.deepEqual(
    request.args.filter((argument, index, args) => args[index - 1] === "-i"),
    ["/run/frame-001.jpg", "/run/board.jpg"],
  );
  assert.match(request.prompt, /transcript-001/);
  assert.match(request.prompt, /frame-001 is attached image 1/);
  assert.match(request.prompt, /Do not inspect any repository/);
  assert.ok(request.args.includes("gpt-5.6-terra"));
  assert.ok(request.args.includes("/plugin/schema.json"));
});
