import assert from "node:assert/strict";
import test from "node:test";

import { validateReconstruction } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/reconstruction-validator.mjs";

const bundle = {
  session: { durationMs: 300_000 },
  evidence: [
    {
      id: "transcript-12",
      type: "transcript",
      startMs: 122_000,
      endMs: 126_000,
      speaker: "A",
      text: "Move this behind the queue.",
    },
    {
      id: "transcript-13",
      type: "transcript",
      startMs: 126_000,
      endMs: 132_000,
      speaker: "B",
      text: "Agreed. Sharp runs after the managed queue.",
    },
    {
      id: "frame-07",
      type: "frame",
      timeMs: 123_000,
      path: "frames/frame-07.jpg",
    },
  ],
};

const validReconstruction = {
  architecture: {
    nodes: [
      { id: "queue", label: "Managed Queue", evidenceIds: ["frame-07"] },
      { id: "worker", label: "Sharp Worker", evidenceIds: ["frame-07"] },
    ],
    edges: [
      {
        id: "edge-1",
        from: "queue",
        to: "worker",
        label: "process",
        evidenceIds: ["transcript-12", "frame-07"],
      },
    ],
  },
  claims: [
    {
      id: "decision-1",
      kind: "decision",
      text: "Move Sharp processing behind the managed queue.",
      confidence: "high",
      evidenceIds: ["transcript-12", "transcript-13", "frame-07"],
    },
  ],
};

test("accepts a reconstruction whose references resolve", () => {
  assert.deepEqual(validateReconstruction(validReconstruction, bundle), []);
});

test("rejects duplicate graph ids and dangling edges", () => {
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.architecture.nodes.push(structuredClone(reconstruction.architecture.nodes[0]));
  reconstruction.architecture.edges[0].to = "missing-node";

  assert.deepEqual(validateReconstruction(reconstruction, bundle), [
    "duplicate node id queue",
    "edge edge-1 references missing node missing-node",
  ]);
});

test("rejects identifiers that could alter generated Mermaid or provenance markers", () => {
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.architecture.nodes[0].id = "queue\nmalicious";
  reconstruction.architecture.edges[0].from = "queue\nmalicious";
  reconstruction.architecture.edges[0].id = "edge--unsafe";
  reconstruction.claims[0].id = "decision-->unsafe";

  assert.deepEqual(validateReconstruction(reconstruction, bundle), [
    "unsafe node id queue\\nmalicious",
    "unsafe edge id edge--unsafe",
    "unsafe claim id decision-->unsafe",
  ]);
});

test("requires timestamped visual corroboration for deictic transcript evidence", () => {
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.claims[0].evidenceIds = ["transcript-12", "transcript-13"];

  assert.deepEqual(validateReconstruction(reconstruction, bundle), [
    "claim decision-1 uses deictic transcript evidence without a timestamped frame",
  ]);
});

test("rejects a proposal labelled as a decision without explicit spoken selection", () => {
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.claims[0].evidenceIds = ["transcript-12", "frame-07"];

  assert.deepEqual(validateReconstruction(reconstruction, bundle), [
    "decision decision-1 lacks explicit spoken selection",
  ]);
});

test("does not treat deliberation or an explicit non-decision as selection", () => {
  const uncertainBundle = structuredClone(bundle);
  uncertainBundle.evidence.find((evidence) => evidence.id === "transcript-13").text =
    "Let's consider a queue, but there is no decision today.";
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.claims[0].evidenceIds = ["transcript-13", "frame-07"];

  assert.deepEqual(validateReconstruction(reconstruction, uncertainBundle), [
    "decision decision-1 lacks explicit spoken selection",
  ]);
});

test("accepts ordinary spoken agreement as explicit selection", () => {
  const agreementBundle = structuredClone(bundle);
  agreementBundle.evidence.find((evidence) => evidence.id === "transcript-13").text =
    "Sounds good. Sharp goes after the managed queue.";
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.claims[0].evidenceIds = ["transcript-13", "frame-07"];

  assert.deepEqual(validateReconstruction(reconstruction, agreementBundle), []);
});

test("matches simple spoken inflections when binding a decision", () => {
  const inflectedBundle = structuredClone(bundle);
  inflectedBundle.evidence.find((evidence) => evidence.id === "transcript-13").text =
    "Agreed. Sharp runs in the worker after the managed queue.";
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.claims[0].text =
    "Sharp image processing will run in a worker after the managed queue.";
  reconstruction.claims[0].evidenceIds = ["transcript-13", "frame-07"];

  assert.deepEqual(validateReconstruction(reconstruction, inflectedBundle), []);
});

test("requires spoken selection to identify the decision claim", () => {
  const mismatchedBundle = structuredClone(bundle);
  mismatchedBundle.evidence.find((evidence) => evidence.id === "transcript-13").text =
    "Agreed. Use SQS.";
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.claims[0].text = "Use Kafka.";
  reconstruction.claims[0].evidenceIds = ["transcript-13", "frame-07"];

  assert.deepEqual(validateReconstruction(reconstruction, mismatchedBundle), [
    "decision decision-1 spoken selection does not identify the claim",
  ]);
});

test("does not bind a decision through generic domain words alone", () => {
  const mismatchedBundle = structuredClone(bundle);
  mismatchedBundle.evidence.find((evidence) => evidence.id === "transcript-13").text =
    "Agreed. Use SQS for image jobs.";
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.claims[0].text = "Use Kafka for image jobs.";
  reconstruction.claims[0].evidenceIds = ["transcript-13", "frame-07"];

  assert.deepEqual(validateReconstruction(reconstruction, mismatchedBundle), [
    "decision decision-1 spoken selection does not identify the claim",
  ]);
});

test("requires spoken selection to identify every specific claim term", () => {
  const mismatchedBundle = structuredClone(bundle);
  mismatchedBundle.evidence.find((evidence) => evidence.id === "transcript-13").text =
    "Agreed. Move the metadata database behind the managed queue.";
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.claims[0].evidenceIds = ["transcript-13", "frame-07"];

  assert.deepEqual(validateReconstruction(reconstruction, mismatchedBundle), [
    "decision decision-1 spoken selection does not identify the claim",
  ]);
});

test("rejects missing evidence and decisions without transcript corroboration", () => {
  const reconstruction = structuredClone(validReconstruction);
  reconstruction.claims[0].evidenceIds = ["frame-07", "missing-evidence"];

  assert.deepEqual(validateReconstruction(reconstruction, bundle), [
    "claim decision-1 references missing evidence missing-evidence",
    "decision decision-1 lacks transcript corroboration",
  ]);
});
