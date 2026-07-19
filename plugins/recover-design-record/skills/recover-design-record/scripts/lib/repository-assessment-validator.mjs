import { execFile as execFileCallback } from "node:child_process";
import { realpath } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const execFile = promisify(execFileCallback);

const EVIDENCE_REQUIRED = new Set(["supported", "contradicted"]);
const STATUSES = new Set(["supported", "contradicted", "not-found", "ambiguous"]);

function isInside(root, candidate) {
  return candidate === root || candidate.startsWith(`${root}${path.sep}`);
}

async function validateFact(fact, repoRoot, repositoryCommit, errors) {
  const lexicalPath = path.resolve(repoRoot, fact.path);
  if (
    path.isAbsolute(fact.path) ||
    fact.path.includes("\\") ||
    fact.path === "." ||
    path.posix.normalize(fact.path) !== fact.path ||
    !isInside(repoRoot, lexicalPath)
  ) {
    errors.push(`fact ${fact.id} path escapes repository: ${fact.path}`);
    return;
  }

  let committedContents;
  try {
    const { stdout } = await execFile(
      "git",
      ["-C", repoRoot, "show", `${repositoryCommit}:${fact.path}`],
      { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
    );
    committedContents = stdout;
  } catch {
    errors.push(`fact ${fact.id} path does not exist at pinned commit: ${fact.path}`);
    return;
  }
  if (fact.verified !== true) {
    errors.push(`fact ${fact.id} is not verified`);
  }

  const lineCount = committedContents.split("\n").length;
  if (
    !Number.isInteger(fact.startLine) ||
    !Number.isInteger(fact.endLine) ||
    fact.startLine < 1 ||
    fact.endLine < fact.startLine ||
    fact.endLine > lineCount
  ) {
    errors.push(`fact ${fact.id} has invalid line range ${fact.startLine}-${fact.endLine}`);
  }
}

export function validateRepositoryAssessmentShape(assessment, record) {
  const errors = [];
  const approvedClaimIds = new Set(
    record.claims.filter((claim) => claim.approved).map((claim) => claim.id),
  );
  const assessedClaimIds = new Set(assessment.results.map((result) => result.claimId));

  for (const claimId of approvedClaimIds) {
    if (!assessedClaimIds.has(claimId)) {
      errors.push(`assessment missing approved claim ${claimId}`);
    }
  }

  const seenClaims = new Set();
  const seenFacts = new Set();
  for (const result of assessment.results) {
    if (!approvedClaimIds.has(result.claimId)) {
      errors.push(`assessment includes unapproved or unknown claim ${result.claimId}`);
    }
    if (seenClaims.has(result.claimId)) {
      errors.push(`assessment duplicates claim ${result.claimId}`);
    }
    seenClaims.add(result.claimId);

    if (!STATUSES.has(result.status)) {
      errors.push(`assessment has invalid status ${result.status} for ${result.claimId}`);
    }
    if (EVIDENCE_REQUIRED.has(result.status) && result.facts.length === 0) {
      errors.push(`${result.status} claim ${result.claimId} lacks repository facts`);
    }
    for (const fact of result.facts) {
      if (seenFacts.has(fact.id)) errors.push(`assessment duplicates fact ${fact.id}`);
      seenFacts.add(fact.id);
    }
  }

  return errors;
}

export async function validateRepositoryAssessment(assessment, record, repositoryRoot) {
  const errors = validateRepositoryAssessmentShape(assessment, record);
  const repoRoot = await realpath(repositoryRoot);
  for (const result of assessment.results) {
    for (const fact of result.facts) {
      await validateFact(fact, repoRoot, assessment.repositoryCommit, errors);
    }
  }
  return errors;
}
