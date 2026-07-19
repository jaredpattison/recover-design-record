import assert from "node:assert/strict";
import test from "node:test";

import { validatePublication } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/publication-guard.mjs";

test("blocks publication before both approvals", () => {
  assert.deepEqual(
    validatePublication({
      semanticApprovedAt: null,
      publicationApprovedAt: null,
      changedPaths: ["docs/adr/0002-image-processing.md"],
    }),
    ["semantic approval missing", "publication approval missing"],
  );
});

test("blocks source-code changes even after approval", () => {
  assert.deepEqual(
    validatePublication({
      semanticApprovedAt: "2026-07-18T12:00:00.000Z",
      publicationApprovedAt: "2026-07-18T12:05:00.000Z",
      changedPaths: ["docs/adr/0002-image-processing.md", "src/worker.ts"],
    }),
    ["publication contains non-documentation path src/worker.ts"],
  );
});

test("blocks executable MDX documentation", () => {
  assert.deepEqual(
    validatePublication({
      semanticApprovedAt: "2026-07-18T12:00:00.000Z",
      publicationApprovedAt: "2026-07-18T12:05:00.000Z",
      changedPaths: ["docs/adr/0002-image-processing.mdx"],
    }),
    ["publication contains non-documentation path docs/adr/0002-image-processing.mdx"],
  );
});

test("allows approved documentation-only changes", () => {
  assert.deepEqual(
    validatePublication({
      semanticApprovedAt: "2026-07-18T12:00:00.000Z",
      publicationApprovedAt: "2026-07-18T12:05:00.000Z",
      changedPaths: [
        "docs/adr/0002-image-processing.md",
        "docs/architecture/image-flow.mmd",
        "adr/0003-cache.md",
      ],
    }),
    [],
  );
});
