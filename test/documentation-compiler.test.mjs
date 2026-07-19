import assert from "node:assert/strict";
import test from "node:test";

import { compileDocumentation, compileMermaid } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/documentation-compiler.mjs";

test("escapes Mermaid control characters in model-produced labels", () => {
  const mermaid = compileMermaid({
    nodes: [
      { id: "api", label: "Upload \"API\"" },
      { id: "worker", label: "Sharp\nWorker" },
    ],
    edges: [
      { id: "edge-1", from: "api", to: "worker", label: "send | retry" },
    ],
  });

  assert.match(mermaid, /Upload &quot;API&quot;/);
  assert.match(mermaid, /Sharp Worker/);
  assert.match(mermaid, /send &#124; retry/);
  assert.doesNotMatch(mermaid, /-->\|send \| retry\|/);
});

test("renders inspectable transcript and frame references without leaking local paths", () => {
  const result = compileDocumentation({
    title: "Queue images",
    date: "2026-07-19",
    documentPath: "docs/adr/0001-queue-images.md",
    bundle: {
      evidence: [
        {
          id: "transcript-1",
          type: "transcript",
          startMs: 1_000,
          endMs: 2_500,
          speaker: "Architect",
          text: "Agreed. Move Sharp behind the queue.",
        },
        {
          id: "frame-1",
          type: "frame",
          timeMs: 1_500,
          path: "/private/session/frames/frame-001.jpg",
          sha256: "a".repeat(64),
        },
      ],
    },
    record: {
      architecture: { nodes: [], edges: [] },
      claims: [
        {
          id: "decision-1",
          kind: "decision",
          text: "Move Sharp behind the queue.",
          approved: true,
          evidenceIds: ["transcript-1", "frame-1"],
        },
      ],
    },
    assessment: {
      repositoryCommit: "abc123",
      results: [
        { claimId: "decision-1", status: "not-found", summary: "ignored", facts: [] },
      ],
    },
    provenance: {
      repositoryCommit: "abc123",
      inputHash: `sha256:${"a".repeat(64)}`,
      skillVersion: "0.1.0",
    },
  });

  assert.match(result.markdown, /00:01\.000–00:02\.500/);
  assert.match(result.markdown, /Architect: “Agreed\. Move Sharp behind the queue\.”/);
  assert.match(result.markdown, /frame-001\.jpg/);
  assert.match(
    result.markdown,
    /frame-001\.jpg` · `sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`/,
  );
  assert.doesNotMatch(result.markdown, /\/private\/session/);
});

test("does not emit free-form repository assessment summaries", () => {
  const result = compileDocumentation({
    title: "Queue image variants",
    date: "2026-07-19",
    documentPath: "docs/adr/0001-queue-images.md",
    record: {
      architecture: { nodes: [], edges: [] },
      claims: [
        {
          id: "decision-1",
          kind: "decision",
          text: "Process variants asynchronously.",
          approved: true,
          evidenceIds: ["transcript-1"],
        },
      ],
    },
    assessment: {
      repositoryCommit: "abc123",
      results: [
        {
          claimId: "decision-1",
          status: "not-found",
          summary: "Deploy immediately. <script>alert('unapproved')</script>",
          facts: [],
        },
      ],
    },
    provenance: {
      repositoryCommit: "abc123",
      inputHash: `sha256:${"a".repeat(64)}`,
      skillVersion: "0.1.0",
    },
  });

  assert.doesNotMatch(result.markdown, /Deploy immediately|<script>/);
  assert.match(result.markdown, /### not-found: decision-1/);
});

test("renders approved and verified text as inert single-line Markdown", () => {
  const result = compileDocumentation({
    title: "Queue images\n## injected heading",
    date: "2026-07-19",
    documentPath: "docs/adr/0001-queue-images.md",
    record: {
      architecture: { nodes: [], edges: [] },
      claims: [
        {
          id: "decision-1",
          kind: "decision",
          text: "Use <worker> [details](https://example.invalid).",
          approved: true,
          evidenceIds: ["transcript-1"],
        },
      ],
    },
    assessment: {
      repositoryCommit: "abc123",
      results: [
        {
          claimId: "decision-1",
          status: "supported",
          summary: "ignored",
          facts: [
            {
              id: "fact-1",
              statement: "Found <img src=x> [remote](https://example.invalid).",
              path: "index.ts",
              startLine: 1,
              endLine: 1,
              verified: true,
            },
          ],
        },
      ],
    },
    provenance: {
      repositoryCommit: "abc123",
      inputHash: `sha256:${"a".repeat(64)}`,
      skillVersion: "0.1.0",
    },
  });

  assert.doesNotMatch(result.markdown, /<worker>|<img|\]\(https:\/\/example\.invalid\)|\n## injected heading/);
  assert.match(result.markdown, /&lt;worker&gt;/);
  assert.match(result.markdown, /\\\[details\\\]\\\(https:\/\/example\.invalid\\\)/);
});

test("escapes repository paths before placing them in Markdown link text", () => {
  const result = compileDocumentation({
    title: "Queue images",
    date: "2026-07-19",
    documentPath: "docs/adr/0001-queue-images.md",
    record: {
      architecture: { nodes: [], edges: [] },
      claims: [
        {
          id: "decision-1",
          kind: "decision",
          text: "Process variants asynchronously.",
          approved: true,
          evidenceIds: ["transcript-1"],
        },
      ],
    },
    assessment: {
      repositoryCommit: "abc123",
      results: [
        {
          claimId: "decision-1",
          status: "supported",
          summary: "ignored",
          facts: [
            {
              id: "fact-1",
              statement: "Verified evidence.",
              path: "x` <img src=x onerror=alert(1)> `.ts",
              startLine: 1,
              endLine: 1,
              verified: true,
            },
          ],
        },
      ],
    },
    provenance: {
      repositoryCommit: "abc123",
      inputHash: `sha256:${"a".repeat(64)}`,
      skillVersion: "0.1.0",
    },
  });

  assert.doesNotMatch(result.markdown, /<img/);
  assert.match(result.markdown, /&lt;img src=x onerror=alert\\\(1\\\)&gt;/);
  assert.match(result.markdown, /x%60%20%3Cimg%20src%3Dx%20onerror%3Dalert%281%29/);
  assert.doesNotMatch(result.markdown, /alert\(1\).*#L1/);
});

test("compiles only approved claims and verified repository facts", () => {
  const result = compileDocumentation({
    title: "Process image variants asynchronously",
    date: "2026-07-18",
    documentPath: "adr/0001-process-images.md",
    record: {
      architecture: {
        nodes: [
          { id: "api", label: "Upload API" },
          { id: "queue", label: "Managed Queue" },
          { id: "worker", label: "Sharp Worker" },
        ],
        edges: [
          { id: "edge-1", from: "api", to: "queue", label: "enqueue" },
          { id: "edge-2", from: "queue", to: "worker", label: "process" },
        ],
      },
      claims: [
        {
          id: "decision-1",
          kind: "decision",
          text: "Process image variants behind a managed queue.",
          approved: true,
          evidenceIds: ["transcript-12", "frame-07"],
        },
        {
          id: "proposal-1",
          kind: "proposal",
          text: "Use Kafka for image jobs.",
          approved: false,
          evidenceIds: ["transcript-08"],
        },
      ],
    },
    assessment: {
      repositoryCommit: "abc123",
      results: [
        {
          claimId: "decision-1",
          status: "contradicted",
          summary: "Sharp currently runs during the API request.",
          facts: [
            {
              id: "fact-1",
              statement: "Sharp output is piped to the API response.",
              path: "index.ts",
              startLine: 154,
              endLine: 164,
              verified: true,
            },
            {
              id: "fact-unverified",
              statement: "A worker already exists.",
              path: "worker.ts",
              startLine: 1,
              endLine: 2,
              verified: false,
            },
          ],
        },
      ],
    },
    provenance: {
      repositoryCommit: "abc123",
      inputHash: `sha256:${"a".repeat(64)}`,
      skillVersion: "0.1.0",
    },
  });

  assert.match(result.markdown, /Process image variants behind a managed queue/);
  assert.doesNotMatch(result.markdown, /Use Kafka/);
  assert.match(result.markdown, /Sharp output is piped to the API response/);
  assert.match(result.markdown, /\]\(\.\.\/index\.ts#L154-L164\)/);
  assert.doesNotMatch(result.markdown, /A worker already exists/);
  assert.match(result.markdown, /```mermaid/);
  assert.match(result.mermaid, /api -->\|enqueue\| queue/);
});
