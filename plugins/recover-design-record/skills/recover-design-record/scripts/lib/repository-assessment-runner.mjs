import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { executeCodexRequest } from "./codex-process.mjs";
import { validateRepositoryAssessment } from "./repository-assessment-validator.mjs";

export function buildRepositoryAssessmentRequest({
  record,
  repositoryCommit,
  repoRoot,
  analysisRoot = repoRoot,
  schemaPath,
  outputPath,
}) {
  const approvedClaims = record.claims
    .filter((claim) => claim.approved)
    .map(({ id, kind, text, confidence }) => ({ id, kind, text, confidence }));
  const args = [
    "exec",
    "--ephemeral",
    "--ignore-user-config",
    "--skip-git-repo-check",
    "-s",
    "read-only",
    "-C",
    analysisRoot,
    "-m",
    "gpt-5.6-terra",
    "--output-schema",
    schemaPath,
    "-o",
    outputPath,
    "-",
  ];
  const prompt = `Assess each approved design claim against repository evidence at commit ${repositoryCommit}. The working directory is an exported snapshot and intentionally has no .git directory; do not run Git commands.

Return exactly one result per supplied claim. Use only supported, contradicted, not-found, or ambiguous. Zero contradicted claims is valid. Never manufacture a conflict. Missing implementation of a future decision is not a contradiction; use not-found unless repository evidence establishes an incompatible decision or constraint. A claim about current behavior may be contradicted by current implementation. Supported and contradicted require concrete facts with repository-relative paths and exact line ranges. Use not-found when relevant evidence is absent. Use ambiguous when available evidence cannot establish one conclusion. Do not run repository scripts, hooks, builds, tests, package managers, or network commands. Read files and search text only. Return only the required structured output.

Approved design claims:
${JSON.stringify(approvedClaims, null, 2)}
`;

  return { command: "codex", args, prompt };
}

export async function runRepositoryAssessment({
  record,
  repositoryCommit,
  repoRoot,
  analysisRoot = repoRoot,
  schemaPath,
  outputPath,
  execute = executeCodexRequest,
}) {
  await mkdir(path.dirname(outputPath), { recursive: true });
  const request = buildRepositoryAssessmentRequest({
    record,
    repositoryCommit,
    repoRoot,
    analysisRoot,
    schemaPath,
    outputPath,
  });
  await execute(request);

  const assessment = JSON.parse(await readFile(outputPath, "utf8"));
  if (assessment.repositoryCommit !== repositoryCommit) {
    throw new Error(
      `assessment commit ${assessment.repositoryCommit} does not match ${repositoryCommit}`,
    );
  }
  const errors = await validateRepositoryAssessment(assessment, record, repoRoot);
  if (errors.length > 0) {
    throw new Error(`invalid repository assessment:\n- ${errors.join("\n- ")}`);
  }
  await writeFile(outputPath, `${JSON.stringify(assessment, null, 2)}\n`, "utf8");
  return assessment;
}
