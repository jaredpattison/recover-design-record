import path from "node:path";

function escapeMermaidLabel(value) {
  return String(value)
    .replace(/[\r\n]+/g, " ")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("|", "&#124;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeMarkdownText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/[\r\n]+/g, " ")
    .replaceAll("\\", "\\\\")
    .replaceAll("`", "\\`")
    .replaceAll("[", "\\[")
    .replaceAll("]", "\\]")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)")
    .replaceAll("!", "\\!");
}

function formatEvidenceTime(timeMs) {
  const minutes = Math.floor(timeMs / 60_000);
  const seconds = Math.floor((timeMs % 60_000) / 1_000);
  const milliseconds = timeMs % 1_000;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(milliseconds).padStart(3, "0")}`;
}

function describeEvidence(evidence) {
  if (evidence.type === "transcript") {
    return `transcript ${formatEvidenceTime(evidence.startMs)}–${formatEvidenceTime(evidence.endMs)} · ${escapeMarkdownText(evidence.speaker)}: “${escapeMarkdownText(evidence.text)}”`;
  }
  const digest = evidence.sha256 ? ` · \`sha256:${evidence.sha256}\`` : "";
  if (evidence.type === "frame") {
    return `frame at ${formatEvidenceTime(evidence.timeMs)} · \`${path.basename(evidence.path)}\`${digest}`;
  }
  return `board photo · \`${path.basename(evidence.path)}\`${digest}`;
}

function encodePathSegment(segment) {
  return encodeURIComponent(segment).replace(/[!'()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function linkToLines(factPath, startLine, endLine, documentPath) {
  const suffix = startLine === endLine ? `#L${startLine}` : `#L${startLine}-L${endLine}`;
  const relativePath = path.posix.relative(path.posix.dirname(documentPath), factPath);
  const href = relativePath
    .split("/")
    .map((segment) => (segment === ".." ? segment : encodePathSegment(segment)))
    .join("/");
  const label = `${factPath}:${startLine}${startLine === endLine ? "" : `-${endLine}`}`;
  return `[${escapeMarkdownText(label)}](${href}${suffix})`;
}

export function compileMermaid(architecture) {
  const nodeLines = architecture.nodes.map(
    (node) => `  ${node.id}["${escapeMermaidLabel(node.label)}"]`,
  );
  const edgeLines = architecture.edges.map(
    (edge) =>
      `  ${edge.from} -->${edge.label ? `|${escapeMermaidLabel(edge.label)}|` : ""} ${edge.to}`,
  );

  return ["flowchart LR", ...nodeLines, ...edgeLines].join("\n");
}

export function compileDocumentation({
  title,
  date,
  documentPath = "docs/adr/design-record.md",
  bundle,
  record,
  assessment,
  provenance,
}) {
  if (provenance.repositoryCommit !== assessment.repositoryCommit) {
    throw new Error("documentation provenance commit does not match repository assessment");
  }
  if (!/^sha256:[a-f0-9]{64}$/.test(provenance.inputHash)) {
    throw new Error("documentation provenance has an invalid input hash");
  }
  const approvedClaims = record.claims.filter((claim) => claim.approved);
  const approvedClaimIds = new Set(approvedClaims.map((claim) => claim.id));
  const mermaid = compileMermaid(record.architecture);

  const decisions = approvedClaims.filter((claim) => claim.kind === "decision");
  const otherClaims = approvedClaims.filter((claim) => claim.kind !== "decision");
  const assessmentResults = assessment.results.filter((result) => approvedClaimIds.has(result.claimId));

  const lines = [
    `# ${escapeMarkdownText(title)}`,
    "",
    "- Status: Proposed",
    `- Date: ${escapeMarkdownText(date)}`,
    "",
    "## Decision",
    "",
    ...decisions.map(
      (claim) => `- ${escapeMarkdownText(claim.text)} <!-- claim:${claim.id} -->`,
    ),
    "",
    "## Architecture",
    "",
    "```mermaid",
    mermaid,
    "```",
  ];

  if (otherClaims.length > 0) {
    lines.push(
      "",
      "## Other reviewed claims",
      "",
      ...otherClaims.map(
        (claim) =>
          `- **${claim.kind}:** ${escapeMarkdownText(claim.text)} <!-- claim:${claim.id} -->`,
      ),
    );
  }

  lines.push("", "## Repository assessment", "");
  for (const result of assessmentResults) {
    lines.push(`### ${result.status}: ${result.claimId}`, "");
    const verifiedFacts = result.facts.filter((candidate) => candidate.verified);
    for (const fact of verifiedFacts) {
      lines.push(
        `- ${escapeMarkdownText(fact.statement)} ${linkToLines(fact.path, fact.startLine, fact.endLine, documentPath)} <!-- fact:${fact.id} -->`,
      );
    }
    lines.push("");
  }

  lines.push("## Session evidence", "");
  const evidenceById = new Map((bundle?.evidence ?? []).map((evidence) => [evidence.id, evidence]));
  for (const claim of approvedClaims) {
    lines.push(`### ${claim.id}`, "");
    for (const evidenceId of claim.evidenceIds ?? []) {
      const evidence = evidenceById.get(evidenceId);
      lines.push(
        evidence
          ? `- \`${evidenceId}\` · ${describeEvidence(evidence)}`
          : `- \`${evidenceId}\``,
      );
    }
    lines.push("");
  }

  lines.push(
    "",
    "## Provenance",
    "",
    `- Repository commit: \`${provenance.repositoryCommit}\``,
    `- Input bundle: \`${provenance.inputHash}\``,
    `- Skill version: \`${provenance.skillVersion}\``,
    "",
  );

  return { mermaid, markdown: lines.join("\n") };
}
