import assert from "node:assert/strict";
import { execFile as execFileCallback } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import test from "node:test";

import { runReplay } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/replay.mjs";
import { createPinnedReplayTarget } from "../test-support/replay-target.mjs";

const fixtureDir = path.resolve("plugins/recover-design-record/fixtures/image-pipeline");
const execFile = promisify(execFileCallback);

test("rejects a replay fixture whose saved model output changed", async () => {
  const copiedFixture = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-fixture-"));
  const repoDir = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-test-"));
  await cp(fixtureDir, copiedFixture, { recursive: true });
  await writeFile(path.join(copiedFixture, "session-reconstruction.json"), "{}\n");

  await assert.rejects(
    () => runReplay({ fixtureDir: copiedFixture, repoDir }),
    /fixture hash mismatch for session-reconstruction.json/,
  );
});

test("replay requires a hash for the referenced source recording", async () => {
  const pinned = await createPinnedReplayTarget(fixtureDir);
  const manifestPath = path.join(pinned.fixtureDir, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  delete manifest.hashes["session.mp4"];
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  await assert.rejects(
    () => runReplay(pinned),
    /fixture manifest does not hash source media session\.mp4/,
  );
});

test("replay requires hashes for every referenced visual evidence file", async () => {
  const copiedFixture = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-fixture-"));
  const repoDir = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-test-"));
  await cp(fixtureDir, copiedFixture, { recursive: true });
  const manifestPath = path.join(copiedFixture, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  delete manifest.hashes["frames/frame-07.jpg"];
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  await assert.rejects(
    () => runReplay({ fixtureDir: copiedFixture, repoDir }),
    /fixture manifest does not hash visual evidence frames\/frame-07\.jpg/,
  );
});

test("replay rejects a visual evidence digest that does not match the hashed file", async () => {
  const pinned = await createPinnedReplayTarget(fixtureDir);
  const bundlePath = path.join(pinned.fixtureDir, "session-bundle.json");
  const provenancePath = path.join(pinned.fixtureDir, "run-provenance.json");
  const manifestPath = path.join(pinned.fixtureDir, "manifest.json");
  const bundle = JSON.parse(await readFile(bundlePath, "utf8"));
  const provenance = JSON.parse(await readFile(provenancePath, "utf8"));
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  bundle.evidence.find((evidence) => evidence.id === "frame-07").sha256 = "0".repeat(64);
  await writeFile(bundlePath, `${JSON.stringify(bundle, null, 2)}\n`);
  manifest.hashes["session-bundle.json"] = createHash("sha256")
    .update(await readFile(bundlePath))
    .digest("hex");
  provenance.inputHash = `sha256:${manifest.hashes["session-bundle.json"]}`;
  await writeFile(provenancePath, `${JSON.stringify(provenance, null, 2)}\n`);
  manifest.hashes["run-provenance.json"] = createHash("sha256")
    .update(await readFile(provenancePath))
    .digest("hex");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  await assert.rejects(
    () => runReplay(pinned),
    /visual evidence frame-07 digest does not match frames\/frame-07\.jpg/,
  );
});

test("replay rejects provenance for a different Session Bundle", async () => {
  const pinned = await createPinnedReplayTarget(fixtureDir);
  const provenancePath = path.join(pinned.fixtureDir, "run-provenance.json");
  const manifestPath = path.join(pinned.fixtureDir, "manifest.json");
  const provenance = JSON.parse(await readFile(provenancePath, "utf8"));
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  provenance.inputHash = `sha256:${"b".repeat(64)}`;
  await writeFile(provenancePath, `${JSON.stringify(provenance, null, 2)}\n`);
  manifest.hashes["run-provenance.json"] = createHash("sha256")
    .update(await readFile(provenancePath))
    .digest("hex");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  await assert.rejects(
    () => runReplay(pinned),
    /provenance input hash does not match the hash-checked Session Bundle/,
  );
});

test("replay rejects a repository other than the pinned target", async () => {
  const repoDir = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-wrong-repo-"));
  await execFile("git", ["init", "-b", "main", repoDir]);
  await execFile("git", ["-C", repoDir, "config", "user.name", "Test Author"]);
  await execFile("git", ["-C", repoDir, "config", "user.email", "test@example.com"]);
  await writeFile(path.join(repoDir, "README.md"), "unrelated repository\n");
  await execFile("git", ["-C", repoDir, "add", "README.md"]);
  await execFile("git", ["-C", repoDir, "commit", "-m", "fixture"]);

  await assert.rejects(
    () => runReplay({ fixtureDir, repoDir }),
    /does not match replay repository commit/,
  );
});

test("replay rejects saved facts whose paths do not exist at the pinned commit", async () => {
  const pinned = await createPinnedReplayTarget(fixtureDir, { includeCitedPath: false });

  await assert.rejects(
    () => runReplay(pinned),
    /path does not exist at pinned commit: index\.ts/,
  );
});

test("replay validates saved output and writes approved documentation only", async () => {
  const pinned = await createPinnedReplayTarget(fixtureDir);

  const result = await runReplay(pinned);
  const { repoDir } = pinned;
  const markdown = await readFile(path.join(repoDir, result.relativePath), "utf8");

  assert.equal(result.relativePath, "docs/adr/0001-process-images-asynchronously.md");
  assert.match(markdown, /Move Sharp processing behind a managed queue/);
  assert.match(markdown, /### supported: assumption-storage/);
  assert.match(markdown, /loadImageSafely awaits getStreamableImage/);
  assert.doesNotMatch(markdown, /Add a second metadata database/);
  assert.deepEqual(result.validationErrors, []);
  await assert.rejects(
    () => runReplay(pinned),
    /already exists/,
  );
});
