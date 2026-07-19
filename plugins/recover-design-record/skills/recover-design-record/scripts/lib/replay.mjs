import { execFile as execFileCallback } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { compileDocumentation } from "./documentation-compiler.mjs";
import { isDocumentationPath } from "./publication-guard.mjs";
import { validateReconstruction } from "./reconstruction-validator.mjs";
import { validateRepositoryAssessment } from "./repository-assessment-validator.mjs";
import { validateReviewedRecord } from "./reviewed-record-validator.mjs";

const execFile = promisify(execFileCallback);

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

function resolveInside(root, relativePath) {
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, relativePath);
  if (resolved !== resolvedRoot && !resolved.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error(`path escapes root: ${relativePath}`);
  }
  return resolved;
}

async function verifyFixtureHashes(fixtureDir, hashes) {
  for (const [relativePath, expectedHash] of Object.entries(hashes ?? {})) {
    const contents = await readFile(resolveInside(fixtureDir, relativePath));
    const actualHash = createHash("sha256").update(contents).digest("hex");
    if (actualHash !== expectedHash) {
      throw new Error(`fixture hash mismatch for ${relativePath}`);
    }
  }
}

async function readRepositoryHead(repoDir) {
  try {
    const { stdout } = await execFile("git", ["-C", repoDir, "rev-parse", "HEAD"], {
      encoding: "utf8",
    });
    return stdout.trim();
  } catch {
    throw new Error(`replay target is not a Git repository: ${repoDir}`);
  }
}

export async function runReplay({ fixtureDir, repoDir }) {
  const manifest = await readJson(path.join(fixtureDir, "manifest.json"));
  for (const relativePath of [
    manifest.bundle,
    manifest.reconstruction,
    manifest.reviewedRecord,
    manifest.assessment,
    manifest.provenance,
  ]) {
    if (!Object.hasOwn(manifest.hashes ?? {}, relativePath)) {
      throw new Error(`fixture manifest does not hash saved artifact ${relativePath}`);
    }
  }
  await verifyFixtureHashes(fixtureDir, manifest.hashes);
  const [bundle, reconstruction, record, assessment, provenance] = await Promise.all([
    readJson(resolveInside(fixtureDir, manifest.bundle)),
    readJson(resolveInside(fixtureDir, manifest.reconstruction)),
    readJson(resolveInside(fixtureDir, manifest.reviewedRecord)),
    readJson(resolveInside(fixtureDir, manifest.assessment)),
    readJson(resolveInside(fixtureDir, manifest.provenance)),
  ]);
  if (!Object.hasOwn(manifest.hashes ?? {}, bundle.session.videoPath)) {
    throw new Error(`fixture manifest does not hash source media ${bundle.session.videoPath}`);
  }
  for (const evidence of bundle.evidence.filter(
    (candidate) => candidate.type === "frame" || candidate.type === "board-photo",
  )) {
    if (!Object.hasOwn(manifest.hashes ?? {}, evidence.path)) {
      throw new Error(`fixture manifest does not hash visual evidence ${evidence.path}`);
    }
    if (evidence.sha256 !== manifest.hashes[evidence.path]) {
      throw new Error(
        `visual evidence ${evidence.id} digest does not match ${evidence.path}`,
      );
    }
  }

  const assessmentErrors = await validateRepositoryAssessment(assessment, record, repoDir);
  const validationErrors = [
    ...new Set([
      ...validateReconstruction(reconstruction, bundle),
      ...validateReviewedRecord(record, reconstruction, bundle),
      ...assessmentErrors,
    ]),
  ];
  if (provenance.repositoryCommit !== assessment.repositoryCommit) {
    validationErrors.push("replay provenance commit does not match repository assessment");
  }
  if (provenance.inputHash !== `sha256:${manifest.hashes[manifest.bundle]}`) {
    validationErrors.push(
      "replay provenance input hash does not match the hash-checked Session Bundle",
    );
  }
  const repositoryHead = await readRepositoryHead(repoDir);
  if (repositoryHead !== assessment.repositoryCommit) {
    validationErrors.push(
      `target HEAD ${repositoryHead} does not match replay repository commit ${assessment.repositoryCommit}`,
    );
  }
  if (validationErrors.length > 0) {
    throw new Error(`invalid replay fixture:\n- ${validationErrors.join("\n- ")}`);
  }

  const compiled = compileDocumentation({
    title: manifest.title,
    date: manifest.date,
    documentPath: manifest.outputPath,
    bundle,
    record,
    assessment,
    provenance,
  });
  if (!isDocumentationPath(manifest.outputPath)) {
    throw new Error(`replay output is not a documentation path: ${manifest.outputPath}`);
  }
  const outputPath = resolveInside(repoDir, manifest.outputPath);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, compiled.markdown, { encoding: "utf8", flag: "wx" });

  return {
    relativePath: manifest.outputPath,
    validationErrors,
    mermaid: compiled.mermaid,
  };
}
