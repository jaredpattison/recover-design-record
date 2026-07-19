import { execFile as execFileCallback } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFile = promisify(execFileCallback);

export async function createPinnedReplayTarget(
  sourceFixtureDir,
  { includeCitedPath = true } = {},
) {
  const repoDir = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-target-"));
  await execFile("git", ["init", "-b", "main", repoDir]);
  await execFile("git", ["-C", repoDir, "config", "user.name", "Test Author"]);
  await execFile("git", ["-C", repoDir, "config", "user.email", "test@example.com"]);
  const sourceLines = Array.from({ length: 200 }, (_, index) => `// fixture line ${index + 1}`);
  const committedPath = includeCitedPath ? "index.ts" : "README.md";
  await writeFile(path.join(repoDir, committedPath), `${sourceLines.join("\n")}\n`);
  await execFile("git", ["-C", repoDir, "add", committedPath]);
  await execFile("git", ["-C", repoDir, "commit", "-m", "fixture"]);
  const { stdout } = await execFile("git", ["-C", repoDir, "rev-parse", "HEAD"], {
    encoding: "utf8",
  });
  const repositoryCommit = stdout.trim();

  const fixtureDir = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-fixture-"));
  await cp(sourceFixtureDir, fixtureDir, { recursive: true });
  const assessmentPath = path.join(fixtureDir, "repository-assessment.json");
  const provenancePath = path.join(fixtureDir, "run-provenance.json");
  const manifestPath = path.join(fixtureDir, "manifest.json");
  const assessment = JSON.parse(await readFile(assessmentPath, "utf8"));
  const provenance = JSON.parse(await readFile(provenancePath, "utf8"));
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  assessment.repositoryCommit = repositoryCommit;
  provenance.repositoryCommit = repositoryCommit;
  await writeFile(assessmentPath, `${JSON.stringify(assessment, null, 2)}\n`);
  await writeFile(provenancePath, `${JSON.stringify(provenance, null, 2)}\n`);
  for (const relativePath of Object.keys(manifest.hashes)) {
    const contents = await readFile(path.join(fixtureDir, relativePath));
    manifest.hashes[relativePath] = createHash("sha256").update(contents).digest("hex");
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  return { fixtureDir, repoDir };
}
