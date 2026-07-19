# Product Requirements: Recover Design Record

- Status: Build Week MVP
- Product type: Installable Codex developer-tool plugin
- Supported platform: macOS

## Summary

Recover Design Record turns a short physical software-architecture session into an evidence-backed design record. It combines timestamped speech, evolving whiteboard imagery, and repository evidence; asks a human to approve reconstructed meaning; then produces Mermaid and ADR documentation and can open an approved documentation-only GitHub PR.

The product is not a meeting summarizer or whiteboard digitizer. Its wedge is **physical, code-aware, evidence-backed architecture reconstruction**.

## Problem

Important architecture meaning is often lost after physical whiteboard sessions:

- spoken references such as “move this behind the queue” depend on what someone pointed at;
- a final board does not show whether an idea was accepted, rejected, or left unresolved;
- assumptions about current behavior may be wrong;
- generic notes blur Decisions, Proposals, Rejected Alternatives, Assumptions, and Unresolved Questions;
- manually checking the resulting intent against a repository is slow and inconsistently documented.

Transcript alone cannot resolve visual referents. Board imagery alone cannot establish decision status. Repository state must not be allowed to rewrite what participants meant.

## Target user and job

**User:** A software engineer or architect working in a GitHub-hosted repository after a physical architecture discussion.

**Job:** Recover what the group decided, preserve uncertainty and evidence, compare that reviewed intent with the codebase, and publish a reviewable design record without implementing or merging code.

## Goals

1. Recover architecture relationships and claim status from both conversation and board state.
2. Keep every substantive session claim traceable to recorded evidence.
3. Require human confirmation before reconstructed meaning becomes accepted intent.
4. Assess that approved intent against a pinned repository revision without forcing conflicts.
5. Generate deterministic repository-native documentation.
6. Require separate approval for all branch, commit, push, and PR actions.
7. Give judges a fast, deterministic replay path without nested model calls.

## Non-goals

- generic meeting notes or chat about a meeting;
- live recording or sessions longer than five minutes;
- non-architecture sessions;
- participant identity, attendance, or multi-person approval management;
- arbitrary PDFs, notes, or supporting documents;
- source-code changes or automatic implementation;
- PR merge;
- custom web, desktop, or mobile UI;
- hosted credentials, OpenAI API keys, or API billing;
- non-GitHub publication;
- Windows or Linux support for the MVP.

## Product experience

Codex conversation is the interaction UI. Mermaid and ADR content are the result UI. Git diff and GitHub PR are the review UI.

Live invocation from the repository discussed during the session:

Select **Recover Design Record [Skill]** from Codex's `$` picker; do not select the similarly named `[Plugin]` entry. Codex inserts the namespaced token:

```text
$recover-design-record:recover-design-record /absolute/path/session.mp4 --board /absolute/path/final-board.jpg
```

Prepared replay:

```text
$recover-design-record:recover-design-record --replay image-pipeline
```

The workflow has two independent approval gates:

1. **Semantic Approval** confirms or corrects reconstructed session meaning.
2. **Publication Approval** authorizes the exact documentation change and publication target.

Semantic Approval never implies Publication Approval.

## Inputs and limits

- one MP4 or MOV session video;
- maximum duration: five minutes;
- zero to two JPEG or PNG board-reference photos;
- current Git repository as the target codebase;
- optional trusted whisper.cpp JSON transcript bypass;
- participant and organization recording consent confirmed by the user.

Supported runtime:

- macOS;
- Node.js 22+;
- Codex CLI 0.144.6+ authenticated through a ChatGPT subscription with GPT-5.6 Terra access;
- Git and authenticated GitHub CLI;
- FFmpeg;
- whisper.cpp and a local Whisper model.

No OpenAI API key is required.

## Functional requirements

### 1. Preflight and private run state

The skill must:

- verify the platform, required binaries, minimum Codex version, Codex login, Git repository, and live-mode dependencies;
- fail early with actionable errors;
- remind the user about recording consent for live input;
- keep media and run artifacts under `.design-record/`, excluded locally from Git status;
- never stage session media.

### 2. Local evidence preparation

For a live run, the plugin must:

- probe input type, dimensions, and duration;
- extract 16 kHz mono audio;
- transcribe locally with whisper.cpp unless a trusted transcript is supplied;
- sample periodic board frames and extra frames around visual-reference language;
- copy optional board-reference photos into the private run;
- assign stable Evidence Reference IDs and SHA-256 hashes to every frame and board photo;
- produce a versioned Session Bundle and SHA-256 input hash.

### 3. Isolated multimodal reconstruction

A dedicated ephemeral Codex run must:

- use `gpt-5.6-terra`;
- run outside the target repository so repository content cannot bias session truth;
- receive selected frames, board photos, transcript segments, and an evidence manifest;
- return strict structured output containing architecture nodes and edges, claim classifications, confidence, and Evidence Reference IDs.

Validation must reject dangling evidence, duplicate or unsafe graph IDs, invalid graph edges, Decisions without transcript corroboration, and visually deictic claims without a timestamped frame.

### 4. Semantic review

Before repository analysis, Codex must present:

- Mermaid architecture;
- Decisions;
- Proposals;
- Rejected Alternatives;
- Assumptions;
- Unresolved Questions;
- confidence and exact evidence references.

The user may edit, reclassify, exclude, or leave claims unresolved. The plugin may create a Reviewed Design Record only after explicit Semantic Approval. It must preserve original claim and evidence IDs and record an explicit approval choice for every claim.

### 5. Repository assessment

After Semantic Approval, a separate read-only Codex run must assess only an exported snapshot of tracked files at the pinned commit. Dirty and untracked files must be excluded.

Every approved claim receives exactly one status:

- `supported`;
- `contradicted`;
- `not-found`;
- `ambiguous`.

Zero contradictions is valid. Missing implementation of a future decision is not itself a contradiction. `supported` and `contradicted` require repository-relative paths and exact line ranges, revalidated against the pinned Git object.

The assessment must not run repository scripts, hooks, builds, tests, package managers, or network commands.

### 6. Deterministic documentation

The compiler must create Mermaid and ADR Markdown using only:

- the Reviewed Design Record;
- verified Repository Facts;
- run provenance.

It must not use free-form model prose to reinterpret approved session meaning. It must preserve provenance markers for every approved claim and included fact, choose a safe documentation path, refuse to overwrite an existing ADR, and reject source-code paths.

The ADR must include the decision, architecture, other reviewed claims, repository assessment, session evidence, and provenance.

### 7. Publication boundary

Before publication, Codex must show:

- exact changed paths and diff;
- origin URL;
- base branch and current HEAD;
- proposed branch;
- PR title.

Publication Approval must bind the documentation content and executable mode, origin URL, HEAD commit, branches, and PR title. Any change invalidates approval.

After approval only, the plugin may create a branch, commit, push, and open a GitHub PR. Publication must disable repository hooks, include documentation paths only, and never merge.

If publication is unavailable, the workflow must stop at a validated diff or patch.

### 8. Replay mode

`--replay image-pipeline` must:

- use saved, hash-checked inputs and model results;
- make no nested model calls;
- clearly label reused stages as `saved`;
- present saved approved and excluded claim dispositions;
- retain both approval boundaries;
- exercise validation and deterministic documentation compilation;
- stop before publication unless separately approved.

A distinct secondary fixture must prove the compiler is not hardcoded to the primary scenario and must include uncertainty without requiring a contradiction.

## Trust model and terminology

| Term | Meaning |
|---|---|
| Design Session | A physical software-architecture discussion captured as timestamped speech and evolving board state. |
| Session Evidence | Transcript Segments, timestamped Board Observations, and optional Board Reference Photos. Model knowledge is not evidence. |
| Evidence Reference | A stable link from a reconstructed element to a transcript segment, frame, or board photo. |
| Decision | A selected design choice with explicit spoken corroboration. Silence is not consensus. |
| Proposal | A discussed option not clearly accepted. |
| Rejected Alternative | A proposal explicitly declined, including its reason when recorded. |
| Assumption | A condition treated as true during the session but not yet repository-verified. |
| Unresolved Question | An issue left open, ambiguous, or contradictory. |
| Session Reconstruction | GPT-5.6’s evidence-backed draft of architecture and claim meaning. |
| Semantic Approval | Human confirmation or correction of the reconstruction. |
| Reviewed Design Record | The only approved session-intent input allowed into later stages. |
| Repository Fact | A repository claim backed by pinned commit, relative path, and valid line range. |
| Repository Assessment | Codex’s four-state comparison of reviewed intent with Repository Facts. |
| Documentation Packet | Deterministic Mermaid and ADR content from approved claims, verified facts, and provenance. |
| Publication Approval | Human authorization for the exact docs-only publication operation; never authorization to merge. |
| Run Provenance | Mode, model, repository revision, input hash, and skill/prompt/schema versions identifying a run. |

Untimed board photos may improve legibility but cannot establish chronology. Deictic claims need speech plus timestamped visual evidence. Repository content is Repository Reality, never Session Evidence.

## Acceptance criteria

1. The plugin installs through the documented Codex marketplace path and appears in the `$` picker.
2. One explicit invocation reaches both approval gates.
3. The signature phrase “move this behind the queue” requires transcript and visual evidence to identify the Sharp processor and decision status.
4. Every substantive reconstructed claim resolves to recorded evidence.
5. Uncertainty and excluded claims remain visible during semantic review.
6. Repository analysis uses all four statuses without a forced conflict.
7. Supported and contradicted findings contain valid pinned file/line evidence.
8. Generated Mermaid and ADR content contains only approved claims and verified facts.
9. No existing ADR is overwritten and no source path can pass publication validation.
10. No branch, commit, push, or PR occurs before Publication Approval.
11. Any changed content or publication target invalidates approval.
12. Replay is deterministic, hash-checked, and visibly labelled.
13. The secondary fixture passes without requiring a contradiction.
14. The workflow never changes source code or merges a PR.

## Primary fixture

The staged, disclosed primary session moves synchronous Sharp image processing behind object storage and a managed queue. It records the supported assumption that originals already live in Supabase Storage, rejects Kafka as operationally excessive, includes a false assumption that Sharp already runs in a worker, leaves retry ownership and retention unresolved, and excludes an unaccepted metadata-database proposal during semantic review.

Repository evidence comes from `activenode/supabase-nextjs-image-api` at commit `a3b818a98cf41ee0e8925ad4f3e4454c45dd7b02`. The assumption about existing worker behavior is genuinely contradicted by inline request-path processing. The future queue decision and Kafka rationale need not be contradicted merely because they are absent.
