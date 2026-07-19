import assert from "node:assert/strict";
import test from "node:test";

import { selectFrameTimes } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/frame-selection.mjs";

test("adds focused frames around visual-reference language", () => {
  const times = selectFrameTimes({
    durationMs: 120_000,
    transcript: [
      { startMs: 42_000, endMs: 46_000, text: "Move this behind the queue." },
      { startMs: 88_000, endMs: 91_000, text: "Retry policy remains open." },
    ],
    intervalMs: 30_000,
  });

  assert.deepEqual(times, [0, 30_000, 43_000, 44_000, 45_000, 60_000, 90_000, 119_500]);
});

test("deduplicates nearby frame times", () => {
  const times = selectFrameTimes({
    durationMs: 5_000,
    transcript: [
      { startMs: 900, endMs: 1_100, text: "Put that here." },
    ],
    intervalMs: 1_000,
  });

  assert.deepEqual(times, [0, 1_000, 2_000, 3_000, 4_000, 4_500]);
});
