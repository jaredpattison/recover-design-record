import assert from "node:assert/strict";
import test from "node:test";

import { validateDocumentationContent } from "../plugins/recover-design-record/skills/recover-design-record/scripts/lib/documentation-validator.mjs";

const expectedMarkdown = [
  "# Approved design record",
  "",
  "- Decision text <!-- claim:decision-1 -->",
  "- Fact text <!-- fact:fact-1 -->",
].join("\n");

test("accepts the exact deterministic compiler output", () => {
  assert.deepEqual(
    validateDocumentationContent(expectedMarkdown, expectedMarkdown),
    [],
  );
});

test("rejects additional unapproved prose", () => {
  assert.deepEqual(
    validateDocumentationContent(
      `${expectedMarkdown}\n\n## Unapproved implementation mandate\n\nDeploy immediately.`,
      expectedMarkdown,
    ),
    ["documentation differs from deterministic compiler output"],
  );
});

test("rejects edits to approved compiler output", () => {
  assert.deepEqual(
    validateDocumentationContent(
      expectedMarkdown.replace("Decision text", "Reinterpreted decision"),
      expectedMarkdown,
    ),
    ["documentation differs from deterministic compiler output"],
  );
});
