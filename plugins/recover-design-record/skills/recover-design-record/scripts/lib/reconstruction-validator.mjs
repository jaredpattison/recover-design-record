function validateEvidenceReferences(ownerLabel, evidenceIds, evidenceById, errors) {
  for (const evidenceId of evidenceIds ?? []) {
    if (!evidenceById.has(evidenceId)) {
      errors.push(`${ownerLabel} references missing evidence ${evidenceId}`);
    }
  }
}

const SAFE_ID = /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/;
const DEICTIC_LANGUAGE = /\b(?:move|put|place|draw|connect|shift)\s+(?:this|that|these|those)\b|\b(?:this|that|these|those)\s+(?:box|component|arrow|line|node|service|processor)\b/i;
const EXPLICIT_SELECTION_LANGUAGE = /\b(?:agree(?:d)?|sounds good|approve(?:d)?|accept(?:ed)?|decid(?:e|ed)|select(?:ed)?|choose|chose|go with|we(?:'ll| will)|let's|yes|ship it|that's the plan)\b/i;
const NON_SELECTION_LANGUAGE = /\b(?:maybe|might|could|consider|explore|proposal|propose|not decided|no decision|have not decided|haven't decided)\b/i;
const NON_IDENTIFYING_WORDS = new Set([
  "the", "and", "for", "with", "from", "into", "after", "before", "behind",
  "this", "that", "these", "those", "use", "move", "put", "place", "will",
  "agree", "agreed", "sounds", "good", "approve", "approved", "accept", "accepted",
  "image", "images", "job", "jobs", "service", "services", "component", "components",
  "system", "systems", "process", "processing", "design", "architecture",
]);

function normalizeTerm(word) {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) {
    return word.slice(0, -1);
  }
  return word;
}

function meaningfulTerms(value) {
  return new Set(
    (String(value).toLowerCase().match(/[a-z0-9]+/g) ?? [])
      .map(normalizeTerm)
      .filter((word) => word.length >= 3 && !NON_IDENTIFYING_WORDS.has(word)),
  );
}

function spokenEvidenceIdentifiesClaim(claimText, transcriptEvidence) {
  const claimTerms = meaningfulTerms(claimText);
  const spokenTerms = meaningfulTerms(transcriptEvidence.map((evidence) => evidence.text).join(" "));
  const sharedTermCount = [...claimTerms].filter((term) => spokenTerms.has(term)).length;
  return claimTerms.size > 0 && sharedTermCount === claimTerms.size;
}

function printableId(id) {
  return String(id).replace(/\r/g, "\\r").replace(/\n/g, "\\n");
}

function validateIds(kind, items, errors) {
  for (const item of items) {
    if (!SAFE_ID.test(item.id)) errors.push(`unsafe ${kind} id ${printableId(item.id)}`);
  }
}

function duplicateIds(items) {
  const seen = new Set();
  const duplicates = [];
  for (const item of items) {
    if (seen.has(item.id) && !duplicates.includes(item.id)) duplicates.push(item.id);
    seen.add(item.id);
  }
  return duplicates;
}

export function validateReconstruction(reconstruction, bundle) {
  const errors = [];
  const evidenceById = new Map(bundle.evidence.map((evidence) => [evidence.id, evidence]));
  const nodeIds = new Set(reconstruction.architecture.nodes.map((node) => node.id));

  validateIds("node", reconstruction.architecture.nodes, errors);
  validateIds("edge", reconstruction.architecture.edges, errors);
  validateIds("claim", reconstruction.claims, errors);
  for (const id of duplicateIds(reconstruction.architecture.nodes)) {
    errors.push(`duplicate node id ${id}`);
  }
  for (const id of duplicateIds(reconstruction.architecture.edges)) {
    errors.push(`duplicate edge id ${id}`);
  }
  for (const edge of reconstruction.architecture.edges) {
    for (const nodeId of [edge.from, edge.to]) {
      if (!nodeIds.has(nodeId)) errors.push(`edge ${edge.id} references missing node ${nodeId}`);
    }
  }
  for (const id of duplicateIds(reconstruction.claims)) {
    errors.push(`duplicate claim id ${id}`);
  }

  for (const claim of reconstruction.claims) {
    validateEvidenceReferences(`claim ${claim.id}`, claim.evidenceIds, evidenceById, errors);
    const claimEvidence = (claim.evidenceIds ?? [])
      .map((evidenceId) => evidenceById.get(evidenceId))
      .filter(Boolean);
    if (
      claimEvidence.some(
        (evidence) => evidence.type === "transcript" && DEICTIC_LANGUAGE.test(evidence.text),
      ) &&
      !claimEvidence.some((evidence) => evidence.type === "frame")
    ) {
      errors.push(
        `claim ${claim.id} uses deictic transcript evidence without a timestamped frame`,
      );
    }

    if (claim.kind === "decision") {
      const transcriptEvidence = claimEvidence.filter(
        (evidence) => evidence.type === "transcript",
      );
      if (transcriptEvidence.length === 0) {
        errors.push(`decision ${claim.id} lacks transcript corroboration`);
      } else {
        const hasExplicitSelection = transcriptEvidence.some(
          (evidence) =>
            EXPLICIT_SELECTION_LANGUAGE.test(evidence.text) &&
            !NON_SELECTION_LANGUAGE.test(evidence.text),
        );
        if (!hasExplicitSelection) {
          errors.push(`decision ${claim.id} lacks explicit spoken selection`);
        } else if (!spokenEvidenceIdentifiesClaim(claim.text, transcriptEvidence)) {
          errors.push(`decision ${claim.id} spoken selection does not identify the claim`);
        }
      }
    }
  }

  for (const node of reconstruction.architecture.nodes) {
    validateEvidenceReferences(`node ${node.id}`, node.evidenceIds, evidenceById, errors);
  }

  for (const edge of reconstruction.architecture.edges) {
    validateEvidenceReferences(`edge ${edge.id}`, edge.evidenceIds, evidenceById, errors);
  }

  return errors;
}
