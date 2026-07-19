# Ship a Codex plugin instead of a web application

- Status: Accepted
- Date: 2026-07-18

## Context

The workflow needs conversation, repository context, approval prompts, diff review, and GitHub operations. A custom application would duplicate those surfaces and consume Build Week time without improving the central evidence-recovery problem.

## Decision

Ship Recover Design Record as an installable Codex plugin with one explicitly invoked skill.

The plugin packages:

- workflow instructions;
- local media and Git scripts;
- strict schemas and validators;
- evidence, review, and ADR policies;
- deterministic replay fixtures.

Codex conversation is the interaction UI. Mermaid and ADR are the result UI. Git diff and GitHub PR are the review UI.

## Consequences

- The product is smaller, native to a developer’s repository workflow, and installable through a Codex marketplace.
- Codex supplies existing authentication, sandboxing, conversation, and review surfaces.
- The plugin remains script- and schema-backed rather than becoming an instruction-only prompt.
- Users need Codex; there is no standalone visual application.

## Alternatives rejected

- **Custom web application:** duplicates Codex capabilities and requires hosting, credentials, and bespoke UI.
- **Standalone local CLI only:** loses Codex’s conversational semantic review and explicit skill-discovery experience.
