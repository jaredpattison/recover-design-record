import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { runReplay } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/replay.mjs";
import { createPinnedReplayTarget } from "../test-support/replay-target.mjs";

const fixtureDir = path.resolve("plugins/recover-design-record/fixtures/secondary");
const primaryFixtureDir = path.resolve("plugins/recover-design-record/fixtures/image-pipeline");

test("replay provenance identifies the hash-checked Session Bundle", async () => {
  for (const directory of [primaryFixtureDir, fixtureDir]) {
    const manifest = JSON.parse(await readFile(path.join(directory, "manifest.json"), "utf8"));
    const provenance = JSON.parse(
      await readFile(path.join(directory, manifest.provenance), "utf8"),
    );
    const bundleHash = createHash("sha256")
      .update(await readFile(path.join(directory, manifest.bundle)))
      .digest("hex");
    assert.equal(provenance.inputHash, `sha256:${bundleHash}`);
  }
});

test("prepared fixtures demonstrate all repository assessment statuses", async () => {
  const assessments = await Promise.all(
    [primaryFixtureDir, fixtureDir].map(async (directory) =>
      JSON.parse(await readFile(path.join(directory, "repository-assessment.json"), "utf8")),
    ),
  );
  const statuses = new Set(assessments.flatMap((assessment) => assessment.results.map((result) => result.status)));

  assert.deepEqual([...statuses].sort(), ["ambiguous", "contradicted", "not-found", "supported"]);
});

test("secondary fixture preserves proposal uncertainty without forced conflict", async () => {
  const pinned = await createPinnedReplayTarget(fixtureDir);
  const { repoDir } = pinned;
  const result = await runReplay(pinned);
  const markdown = await readFile(path.join(repoDir, result.relativePath), "utf8");

  assert.match(result.mermaid, /api -->\|proposed\| cache/);
  assert.match(markdown, /proposal-cache/);
  assert.match(markdown, /not-found/);
  assert.match(markdown, /ambiguous/);
  assert.doesNotMatch(markdown, /### contradicted:/);
});
