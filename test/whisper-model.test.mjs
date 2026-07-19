import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { findWhisperModel } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/whisper-model.mjs";

test("discovers an English model from the standard whisper.cpp cache", async () => {
  const homeDir = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-model-"));
  const cache = path.join(homeDir, ".cache", "whisper.cpp");
  await mkdir(cache, { recursive: true });
  await writeFile(path.join(cache, "ggml-small.bin"), "model");
  const english = path.join(cache, "ggml-medium.en-q5_0.bin");
  await writeFile(english, "model");

  assert.equal(findWhisperModel({ homeDir }), english);
});

test("does not silently replace a missing explicit model", () => {
  assert.equal(findWhisperModel({ explicitPath: "/missing/model.bin" }), null);
});
