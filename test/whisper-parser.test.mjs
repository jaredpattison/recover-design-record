import assert from "node:assert/strict";
import test from "node:test";

import { parseWhisperTranscript } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/whisper-parser.mjs";

test("normalizes whisper.cpp segments into timestamped evidence", () => {
  const evidence = parseWhisperTranscript({
    transcription: [
      {
        offsets: { from: 720, to: 8880 },
        text: " Move this behind the queue. ",
      },
      {
        offsets: { from: 8880, to: 9100 },
        text: "   ",
      },
    ],
  });

  assert.deepEqual(evidence, [
    {
      id: "transcript-001",
      type: "transcript",
      startMs: 720,
      endMs: 8880,
      speaker: "unknown",
      text: "Move this behind the queue.",
    },
  ]);
});
