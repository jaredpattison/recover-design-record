# Use staged evidence and approval boundaries

- Status: Accepted
- Date: 2026-07-19

## Context

A single model pass could let repository state bias reconstruction of what participants meant, turn proposals into decisions, manufacture repository conflicts, or publish unreviewed output. Semantic correctness and authorization to change a repository are separate human decisions.

## Decision

Use a staged trust pipeline with explicit data boundaries:

1. Reconstruct Session Evidence in an isolated GPT-5.6 run that cannot inspect the repository.
2. Require Semantic Approval before the reconstruction becomes a Reviewed Design Record.
3. Assess only approved claims against an exported snapshot of tracked files at a pinned commit.
4. Compile Mermaid and ADR content deterministically from approved claim IDs, verified Repository Fact IDs, and provenance.
5. Require Publication Approval for the exact documentation hash, origin URL, HEAD commit, branches, and PR title before branch, commit, push, or PR operations.

Semantic Approval never implies Publication Approval. Repository Reality may support or challenge reviewed intent, but it cannot rewrite Session Evidence. Publication never includes source changes or a merge.

## Consequences

- Humans can correct meaning before codebase context influences the result.
- Repository assessment can report `supported`, `contradicted`, `not-found`, or `ambiguous` without being forced to find a conflict.
- Generated documentation is reproducible from reviewed records and verified facts.
- Approval becomes invalid when content or the publication target changes.
- The workflow is more deliberate and requires two user interactions instead of a one-shot automation.

## Alternatives rejected

- **One model pass over media and repository:** allows repository state to contaminate session interpretation.
- **One approval before publication:** conflates semantic review with authorization for external side effects.
- **Free-form ADR generation after review:** permits new claims or reinterpretation after approval.
- **Automatic PR creation or merge:** exceeds the user’s reviewed authorization boundary.
