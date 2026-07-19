---
name: recover-design-record
description: Recover an evidence-backed architecture design record from a physical whiteboard session, assess approved claims against the current repository, and prepare a documentation-only PR. Use only when explicitly invoked with $recover-design-record:recover-design-record.
---

# Recover Design Record

Run this workflow inside the Git repository discussed during the session. Never summarize generically. Preserve distinction between Session Evidence, human-approved intent, and Repository Reality.

## Resolve paths

Set `SKILL_DIR` to this skill directory. Run bundled scripts with `node "$SKILL_DIR/scripts/<name>.mjs"`. Store private run artifacts under `.design-record/runs/<run-id>/`; never stage that directory.

## Invocation

Live:

```text
$recover-design-record:recover-design-record /absolute/path/session.mp4 --board /absolute/path/final-board.jpg
```

Accept MP4/MOV up to five minutes and zero to two board photos. Replay:

```text
$recover-design-record:recover-design-record --replay image-pipeline
```

Reject missing or ambiguous input instead of guessing paths.

## Stage 0 — preflight

Say **Checking prerequisites…** Run `check-prereqs.mjs --replay` for replay, `check-prereqs.mjs --transcript-json` for live transcript bypass, or `check-prereqs.mjs` for normal live mode. Then run `init-run.mjs --repo "$PWD"`; it adds `.design-record/` only to local `.git/info/exclude` and creates the private run root. Remind user to confirm participant recording consent for live input. Stop on failure.

## Replay path

1. Say replay uses saved, hash-checked model outputs and makes no nested model calls.
2. Read fixture `session-bundle.json`, `session-reconstruction.json`, and `reviewed-design-record.json`. Open and inspect every referenced frame or board-photo path from the fixture directory; show the deictic-reference and agreement stills with timestamp, basename, and SHA-256. Stop if a referenced visual cannot be opened. Present a concise claims/evidence table with each saved `approved` or `excluded` disposition, plus Mermaid. Never imply an excluded proposal is approved.
3. Say **Waiting for semantic review…** Ask explicit Gate 1 question: **Approve this saved semantic design record for repository assessment and documentation?**
4. Do not continue until user answers affirmatively or supplies corrections. Replay fixture corrections are discussion-only; use live mode when persisting changed reconstruction.
5. Run `replay.mjs --fixture image-pipeline --repo "$PWD"`. It already validates reconstruction, review boundary, fixture hashes, and compiled documentation; do not rerun standalone validators.
6. Continue at Gate 2 below.

## Live path

### Stage 1 — prepare evidence

Say **Preparing evidence…** Create run directory. Run `prepare-session.mjs` with video, board paths, output directory, and `--model "$WHISPER_MODEL"`. If user supplied a trusted whisper.cpp JSON transcript, use `--transcript-json` instead. Never invent transcript text or speaker identity.

### Stage 2 — reconstruct

Say **Reconstructing session…** Run `reconstruct-session.mjs` with generated SessionBundle. This launches isolated GPT-5.6 Terra with images and strict schema. If validation fails, stop; do not hand-repair output silently.

Present:

- architecture Mermaid
- Decisions
- Proposals
- Rejected Alternatives
- Assumptions
- Unresolved Questions
- confidence
- exact transcript timestamps and frame paths

Lead with claims needing transcript plus board evidence.

### Gate 1 — semantic approval

Say **Waiting for semantic review…** Ask: **Approve this semantic design record for repository assessment and documentation?**

Allow user to edit text, reclassify claims, correct graph relationships, exclude unsupported claims, or leave uncertainty unresolved. Before explicit approval, do not inspect repository as if claims are intended truth and do not generate docs.

After explicit approval:

1. Write `reviewed-design-record.json` from reconstruction.
2. Preserve all original claim IDs; add `approved: true|false` to each.
3. Add current ISO timestamp as `semanticApprovedAt`.
4. Do not add new claims or evidence IDs.
5. Run `validate-review.mjs`. Stop on failure.

### Stage 3 — repository assessment

Say **Checking repository…** Run `assess-repository.mjs` against current repo and reviewed record.

Present one status per approved claim:

- `supported`
- `contradicted`
- `not-found`
- `ambiguous`

Never frame missing implementation as contradiction. Show verified file/line evidence for supported or contradicted claims. Zero conflicts is valid.

### Stage 4 — documentation

Say **Generating documentation…** Choose existing ADR convention when one exists; otherwise propose `docs/adr/NNNN-short-slug.md`. Ask one targeted question if path or numbering is genuinely ambiguous.

For live mode, run `create-provenance.mjs --input-hash <run>/input.sha256 --assessment <assessment> --output <run>/run-provenance.json`. Then compile with all deterministic inputs:

```text
node "$SKILL_DIR/scripts/compile-documentation.mjs" --bundle <bundle> --record <reviewed-record> --assessment <assessment> --provenance <provenance> --title <title> --date <YYYY-MM-DD> --output <repository-relative-document>
```

Revalidate with the identical inputs; validation must reproduce the compiled bytes exactly:

```text
node "$SKILL_DIR/scripts/validate-documentation.mjs" --bundle <bundle> --record <reviewed-record> --assessment <assessment> --provenance <provenance> --title <title> --date <YYYY-MM-DD> --document <repository-relative-document>
```

Do not let free-form prose add claims after compilation.

Show rendered Mermaid source, ADR, `git status --short`, and exact diff. For an untracked ADR, use `git diff --no-index /dev/null <path>` so user sees complete content.

## Gate 2 — publication approval

Say **Ready for publication review…** State:

- exact changed paths
- origin remote
- base branch and current HEAD commit
- proposed branch
- PR title

Ask: **Approve creating, committing, pushing, and opening this documentation-only PR?**

Do nothing external until explicit approval. Approval must cover current diff; any later file change invalidates it.

After approval only:

1. Run `approve-publication.mjs --record <reviewed-record> --state <run>/publication-approval.json --remote <exact-origin-url> --base <base> --branch <branch> --title <approved-title> --repo "$PWD"`.
2. Create `<run>/pr-body.md` describing evidence, approval boundaries, and provenance.
3. Run `publish-pr.mjs` with state, title, body file, and repo.
4. Return PR URL.
5. Never merge.

If no write permission, stop at validated diff/patch.

## Hard rules

- Session Evidence only for session claims; no model knowledge as evidence.
- Never infer consensus from silence.
- Never force repository conflict.
- No repository scripts, hooks, builds, tests, package installs, or network during read-only assessment.
- No source-code changes.
- No publishing session media without separate explicit approval.
- No branch, commit, push, PR, or merge before Gate 2.
- Never merge.
