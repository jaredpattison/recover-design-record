import assert from "node:assert/strict";
import test from "node:test";

import { validateReviewedRecord } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/reviewed-record-validator.mjs";

const bundle = {
  evidence: [
    { id: "transcript-1", type: "transcript", text: "Agreed. Use the API." },
    { id: "frame-1", type: "frame" },
  ],
};
const reconstruction = {
  architecture: {
    nodes: [{ id: "api", label: "API", evidenceIds: ["frame-1"] }],
    edges: [],
  },
  claims: [
    {
      id: "decision-1",
      kind: "decision",
      text: "Use API.",
      confidence: "high",
      evidenceIds: ["transcript-1", "frame-1"],
    },
  ],
};

test("accepts an explicitly approved reviewed record", () => {
  const record = structuredClone(reconstruction);
  record.semanticApprovedAt = "2026-07-18T12:00:00.000Z";
  record.claims[0].approved = true;

  assert.deepEqual(validateReviewedRecord(record, reconstruction, bundle), []);
});

test("rejects added claims and missing explicit approval", () => {
  const record = structuredClone(reconstruction);
  record.semanticApprovedAt = null;
  record.claims.push({
    id: "invented-claim",
    kind: "decision",
    text: "Invented.",
    confidence: "high",
    approved: true,
    evidenceIds: ["transcript-1"],
  });

  assert.deepEqual(validateReviewedRecord(record, reconstruction, bundle), [
    "semantic approval timestamp missing or invalid",
    "claim decision-1 lacks explicit approval choice",
    "reviewed record includes unknown claim invented-claim",
  ]);
});
