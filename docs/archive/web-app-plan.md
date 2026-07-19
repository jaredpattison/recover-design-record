# Architecture Session Compiler — OpenAI Build Week Plan

## Status

Scope refinement after a formal pivot from Noted on 2026-07-18. The original plan is preserved at `docs/archive/noted-plan.md`.

Deadline: Tuesday, July 21, 2026 at 5:00 PM PT. This plan targets one polished, testable vertical slice and reserves time for deployment, README, demo recording, and Devpost submission.

## Product language

- Headline: **Recover decisions lost after whiteboard sessions**
- Primary CTA: **Recover Design Record**
- Processing state: **Reconstructing session…**

The longer pitch is: recover the decisions, rationale, and architecture hidden inside a physical whiteboard session, then turn the reviewed truth into a code-aware documentation PR.

## Scope statement

This is a single-session developer-tool demonstration, not a production meeting platform. It must prove that GPT-5.6 can reconstruct meaning that neither audio nor board imagery contains alone, and that Codex can safely integrate the human-reviewed result with a real repository.

## Target user and track

Initial user: software engineers and technical leads conducting physical architecture sessions.

Likely track: Developer Tools. Confirm before submission.

## Product thesis

Physical architecture sessions preserve communication bandwidth through fast sketches, gestures, interruptions, shared context, and informal disagreement. Their durable record is usually a whiteboard photo or generic meeting summary. That loses visual references, rejected options, assumptions, unresolved questions, and the boundary between proposals and decisions.

The product reconstructs design intent across timestamped conversation and evolving board state, asks humans to approve that meaning, then checks it against repository reality. Its output is an engineering design record, not meeting notes.

## Differentiation

Generic meeting tools summarize audio. Whiteboard tools digitize diagrams. This product combines temporal physical-board evidence, conversation, and codebase context to determine:

- what visual references such as “move this behind the queue” meant
- what was actually decided versus merely proposed
- which alternatives were rejected and why
- which assumptions or questions remain unresolved
- whether repository evidence supports, contradicts, cannot find, or cannot disambiguate each reviewed claim
- how to place only approved truth into repository-native documentation

The wedge is **physical, code-aware, evidence-backed reconstruction**.

## Product flow

Full product flow runs locally for developers with an authenticated Codex subscription:

1. Upload session video and one or two board photos.
2. Link a GitHub repository.
3. Recover Design Record with GPT-5.6.
4. Review and correct semantic meaning.
5. Let Codex assess reviewed claims against the repository.
6. Review generated ADR, Mermaid, and diff.
7. Approve publication.
8. See the documentation PR in GitHub.

Competition UI uses the same flow. Session assets remain prepared; GitHub repository URL is prefilled but editable. Repository analysis supports repos that local `gh` auth can clone, while acceptance and saved results remain anchored to the prepared target.

## Primary fixture flow

1. Open the prepared session.
2. See a ten-second clip, messy board, one-line problem statement, and editable prefilled GitHub repository URL.
3. Click **Recover Design Record**.
4. GPT-5.6 produces a diagram and classified, evidence-linked claims.
5. Review the reconstruction while Codex's read-only repository inspection runs.
6. Correct or confirm uncertain claims (**Gate 1: Semantic Approval**).
7. Review repository statuses, facts, and any supported Design Conflicts.
8. Click **Generate ADR**.
9. Codex applies the approved content using repository conventions in a sandbox.
10. Review the exact documentation diff (**Gate 2: Publication Approval**).
11. Approve and open a real documentation-only PR.

The user does not need to watch the five-minute source first. Video remains accessible as evidence from individual claims.

## Inputs in scope

### Primary fixture

- one curated five-minute, whiteboard-facing architecture-session video
- one or two high-resolution Board Reference Photos
- an editable GitHub repository URL, prefilled with a prepared fork of `activenode/supabase-nextjs-image-api`

### Secondary verification fixture

- one 60–90 second session
- a different board state and repository facts
- expected invariants exercised through the CLI/test path

The second fixture does not need a polished product flow. It exists to show the pipeline is not hardcoded to one result.

## Ingestion pipeline

A reproducible CLI must:

1. extract audio with FFmpeg
2. transcribe locally with `whisper.cpp`, preserving timestamps and speaker attribution where available
3. select timestamped frames that capture board evolution and visual-reference windows
4. combine transcript, frames, and Board Reference Photos into a versioned SessionBundle
5. hash the prepared inputs for Run Provenance

The local app can reproduce the SessionBundle. The hosted demo starts from prepared assets and saved model results because personal Codex subscription credentials must never be deployed.

## GPT-5.6 reconstruction

The local app invokes a current Codex CLI authenticated through the user's ChatGPT subscription. A dedicated reconstruction run uses GPT-5.6 Terra, image attachments, and `--output-schema` to receive timestamped transcript text, selected board frames, and Board Reference Photos and return a schema-validated Session Reconstruction containing:

- architecture nodes and relationships
- evidence-backed Decisions
- Proposals
- Rejected Alternatives and stated reasons
- Assumptions
- Unresolved Questions
- confidence and ambiguity
- Evidence References, including board regions where reliable

Validation rejects missing evidence IDs, impossible timestamps, invalid board regions, and Decisions without recorded corroboration. Model knowledge is never represented as Session Evidence.

## Primary technical scenario

The prepared Design Session discusses a fork of `activenode/supabase-nextjs-image-api`, whose current request path downloads an image from Supabase, transforms it with Sharp, and streams the result synchronously. The session redesigns that path into an asynchronous pipeline:

- the current request path performs expensive image processing synchronously
- the team considers Kafka and rejects it as unnecessary operational overhead
- the selected direction is object storage → managed queue → worker
- “Move this behind the queue” refers visually to the processor
- repository inspection contradicts one session assumption about current file handling
- retention and retry ownership remain Unresolved Questions

This scenario must remain understandable to judges without prior repository knowledge.

Expected repository-assessment invariants at the pinned upstream revision:

| Reviewed claim | Expected status | Repository evidence |
|---|---|---|
| Original images already live in object storage | `supported` | `index.ts:11` downloads from Supabase Storage |
| Sharp already runs outside the request path | `contradicted` | `index.ts:103`, `154`, and `164` create Sharp processing during `loadImageSafely` and pipe it to the API response |
| Queue and durable job-state infrastructure exist | `not-found` | No queue/worker/job implementation or dependency |
| Existing API can remain backward-compatible after asynchronous processing | `ambiguous` | Current API is synchronous; consumer behavior is outside repository evidence |

These are fixture expectations for tests, not conclusions injected into the Codex prompt.

## Explicit modality proof

The primary prepared result includes a precomputed comparison; it does not perform three live model calls.

| Source | Captured | Missed |
|---|---|---|
| Audio only | An action involving a queue was discussed | Which visual components were referenced |
| Board only | The component relationship | Whether it was accepted, proposed, or rejected |
| Combined | The relationship and its decision status | — |

The signature moment is a phrase such as “move this behind the queue”: transcript supplies the action and board state supplies the referent.

## Gate 1: semantic truth

Before documentation generation, the user can:

- confirm or edit inferred Decisions
- correct architecture relationships
- reclassify Proposals or Rejected Alternatives
- exclude unsupported claims
- leave ambiguity unresolved

The result becomes the Reviewed Design Record. Downstream stages may not use unapproved model claims as accepted session intent.

## Codex repository assessment

The local app validates the entered GitHub URL with `gh`, shallow-clones the repository without submodules into a temporary sandbox, and records its resolved commit SHA. Codex inspects that clone read-only. For each reviewed design claim, it returns one Repository Claim Status:

```ts
type RepositoryClaimStatus =
  | "supported"
  | "contradicted"
  | "not-found"
  | "ambiguous";
```

Each supported conclusion includes Repository Facts with the pinned commit SHA, file path, and line range. The system never instructs Codex to find a conflict. The curated primary fixture contains one known genuine conflict, but zero conflicts is valid for other inputs.

## Documentation generation boundary

Codex may:

- inspect repository documentation conventions
- select the ADR directory, filename, and numbering
- place the supplied Reviewed Design Record into that structure
- add verified Repository Facts
- produce a documentation-only diff in a sandbox

Codex may not:

- reinterpret the Design Session after Semantic Approval
- add new substantive design claims
- turn missing repository evidence into a contradiction
- modify source code
- push, merge, or bypass Publication Approval

Mermaid is generated deterministically from the reviewed architecture graph. The Documentation Packet is assembled from approved claim IDs and verified Repository Fact IDs. Post-generation validation rejects unapproved substantive content before displaying the diff.

## Gate 2: repository change

The user reviews:

- exact files changed
- ADR text
- rendered Mermaid
- source and repository evidence
- the full Git diff

Only explicit Publication Approval allows a narrowly scoped publisher to open a PR. PR creation requires write permission reported by local `gh` auth; otherwise the app stops at a reviewable diff. The app cannot merge the PR.

## Generated output

- rendered Mermaid architecture diagram
- evidence-linked Decisions and Proposals
- Rejected Alternatives and reasons
- Assumptions and Unresolved Questions
- per-claim Repository Assessment
- draft ADR containing only approved claims and verified Repository Facts
- documentation-only Git diff
- real PR against the prepared repository

## Run provenance

The result UI includes a compact provenance panel:

- GPT-5.6 execution: live or cached
- Codex inspection: live or cached
- repository commit SHA
- input-bundle hash
- prompt version
- schema version

A saved successful result opens immediately in both modes. **Re-run analysis** executes GPT-5.6 reconstruction and Codex inspection in the local app. Hosted mode exposes the interactive review flow using clearly identified saved results and never implies that model stages are live.

## Technical architecture

Use a staged, typed pipeline:

1. FFmpeg and transcription create the SessionBundle.
2. GPT-5.6 creates the draft Session Reconstruction.
3. schema and evidence-integrity validation run before rendering
4. the user creates the Reviewed Design Record through Semantic Approval
5. Codex returns a structured Repository Assessment from a read-only clone
6. deterministic compilation creates Mermaid and approved documentation content
7. Codex places the supplied content into repository conventions in a workspace-write sandbox
8. post-generation validation checks claim/fact provenance and documentation-only paths
9. a separate publisher opens the PR after Publication Approval

Preferred implementation:

- macOS only for the competition MVP
- Next.js and TypeScript
- a narrow child-process adapter around current `codex exec`
- GPT-5.6 Terra selected explicitly for reconstruction
- separate read-only and workspace-write Codex runs for repository work
- local `whisper.cpp` and FFmpeg for ingestion
- Zod and reference-integrity validation
- Mermaid
- local Git and GitHub CLI for URL validation, temporary clone, permission checks, and PR publication
- saved-result hosted mode with no personal credentials
- no database or account system

Deep module seams:

- `SessionIngestor.prepare(video) -> SessionBundle`
- `SessionReconstructor.reconstruct(bundle) -> SessionReconstruction`
- `SemanticReviewer.approve(reconstruction, edits) -> ReviewedDesignRecord`
- `RepositoryInspector.inspect(repo, record) -> RepositoryAssessment`
- `DocumentationCompiler.compile(record, assessment) -> DocumentationPacket`
- `ApprovedChangePublisher.publish(packet) -> PullRequest`

## In scope

- the two fixed fixtures described above
- real, reproducible primary video preprocessing through a CLI
- live local GPT-5.6 reconstruction from prepared assets through Codex subscription auth
- live local Codex inspection of a GitHub repository entered by the user
- evidence and uncertainty handling
- explicit audio-only, board-only, and combined comparison
- both human trust gates
- deterministic Mermaid generation
- repository-convention-aware ADR generation
- provenance panel
- documentation-only PR creation
- interactive hosted saved-result mode labelled honestly

## Out of scope

- participant notes
- generic supporting screenshots or sketches
- arbitrary evidence uploads
- free-form ADR templates
- non-GitHub repository hosts
- browser-based GitHub OAuth; local `gh` auth is required
- submodule or Git LFS initialization
- guaranteed PR publication without repository write permission
- arbitrary video uploads in the hosted app
- live meeting recording
- long or production-scale sessions
- continuous frame-by-frame video understanding
- generic meeting summaries
- chat or Dive Deeper
- automatic code implementation
- code-changing PRs
- PR merging
- multi-participant approval workflows
- accounts, projects, sharing, or history
- database or durable user storage
- production background jobs
- mobile-specific UX
- PDFs or general document ingestion
- perfect gesture recognition
- non-architecture meetings
- lectures or the original Noted use case
- implementation-task generation unless all required behavior is complete

## Acceptance criteria

The submission must prove:

1. transcript alone cannot resolve the chosen visual reference
2. board imagery alone cannot establish the chosen decision status
3. combined reconstruction resolves both with retrievable evidence
4. humans can correct uncertainty before downstream action
5. Codex classifies reviewed claims against the entered repository's resolved commit without being forced to invent conflicts
6. every Repository Assessment conclusion has valid file-and-line evidence or an explicit missing/ambiguous status
7. generated ADR content traces only to approved claims and verified Repository Facts
8. generated Mermaid parses and renders
9. the secondary fixture satisfies its automated invariants
10. no code file changes and no PR opens before Publication Approval
11. the real PR changes documentation only
12. Run Provenance accurately identifies live and cached stages
13. the hosted saved-result sample is judge-testable without credentials
14. the local live path is reproducible with documented Codex, GitHub CLI, FFmpeg, and `whisper.cpp` prerequisites
15. README and narrated demo satisfy submission requirements

## Winning demo

1. Open on a ten-second clip and messy board.
2. State: “The transcript heard ‘move this behind the queue’; only the board shows what ‘this’ meant.”
3. Show the combined reconstruction and modality comparison.
4. Open one transcript and board Evidence Reference.
5. Correct or confirm one uncertain claim.
6. Show Codex's repository statuses and the known evidence-backed conflict.
7. Generate the ADR from approved truth.
8. Review the exact documentation-only diff.
9. Approve and open the PR.
10. Briefly show Run Provenance and explain GPT-5.6/Codex roles.

The first 15 seconds must lead with the recovered decision, not the pipeline. The full narrated video must be three minutes or less.

## Build sequence

1. Pin and verify a current Codex CLI using ChatGPT subscription auth, plus local FFmpeg and `whisper.cpp` prerequisites.
2. Select the real public repository and exact technical scenario.
3. Script and record the primary and secondary sessions.
4. Run the multimodal reconstruction spike before building the product shell.
5. Freeze SessionBundle, Session Reconstruction, and repository-assessment schemas.
6. Implement validators and deterministic Mermaid generation.
7. Build the reconstruction, evidence, and Semantic Approval UI.
8. Add Codex read-only repository inspection.
9. Add deterministic documentation compilation and sandboxed placement.
10. Add diff review, Publication Approval, and prepared-repository PR creation.
11. Deploy and test the exact judge path.
12. Record the demo before final polish.
13. Finish README, Codex narrative, `/feedback` ID, repository access, and Devpost submission.

## Scope fallback order

If time fails, cut live PR creation and show a reviewable documentation diff plus previously opened example PR. Live hosted model execution is already excluded; do not spend time embedding or proxying personal subscription credentials.

Do not cut local multimodal reconstruction, explicit modality proof, evidence, Semantic Approval, repository-status semantics, or approved-content validation.

## Submission checklist

- [ ] Devpost submission created
- [ ] Developer Tools track confirmed
- [ ] GPT-5.6 used meaningfully and documented
- [ ] Working hosted demo or judge-accessible sandbox
- [ ] Repository public or shared with required judging accounts
- [ ] README with setup, fixtures, architecture, and testing path
- [ ] Codex contribution and human decision narrative
- [ ] Primary `/feedback` Codex Session ID saved
- [ ] Public YouTube demo no longer than three minutes
- [ ] Demo voiceover explains the product, Codex, and GPT-5.6
- [ ] Demo link tested in an incognito window
- [ ] Existing versus Build Week work documented
- [ ] Submission is not left as a draft

## Open decisions

### Product

- final product name

### Runtime

- saved-result hosting target

### Demo

- exact deictic phrase and board referent
- exact uncertainty correction
- exact three-minute narrative

## Decision log

| Date | Decision | Reason |
|---|---|---|
| 2026-07-18 | Pivot from Noted to an architecture-session compiler | Stronger developer-tool wedge, clearer Codex role, and more concrete output |
| 2026-07-18 | Target physical software architecture sessions only | Avoid a generic meeting product and keep domain output precise |
| 2026-07-18 | Use one curated primary session and pinned public repository | Fit the deadline while preserving multimodal and code-aware depth |
| 2026-07-18 | Use video plus one or two Board Reference Photos | Preserve chronology while keeping inputs focused |
| 2026-07-18 | Build real ingestion as a CLI and start the hosted demo from prepared assets | Preserve technical credibility without judged-path media latency |
| 2026-07-18 | Add a secondary CLI verification fixture | Demonstrate generality without building a second polished product flow |
| 2026-07-18 | Prove modality value with a precomputed baseline comparison | Make the multimodal advantage visible without three expensive live runs |
| 2026-07-18 | Assess each repository claim as supported, contradicted, not-found, or ambiguous | Prevent the system from inventing conflicts to satisfy a demo requirement |
| 2026-07-18 | Separate Semantic Approval from Publication Approval | Prevent unreviewed model meaning from flowing into repository changes |
| 2026-07-18 | Prevent Codex from reinterpreting approved session truth | Preserve human-approved meaning while still using repository conventions |
| 2026-07-18 | Track model and input provenance visibly | Make the technical execution auditable and distinguish live from cached results |
| 2026-07-18 | Use “Recover Design Record” as the CTA and “Reconstructing session…” as processing language | Lead with recovered user value while describing the technical operation accurately |
| 2026-07-18 | Demonstrate an asynchronous image-processing redesign | The synchronous-to-object-storage/queue/worker change is visually clear, technically meaningful, and supports an intuitive deictic-reference test |
| 2026-07-18 | Use a pinned fork of `activenode/supabase-nextjs-image-api` as the demo target | It is a real, compact TypeScript codebase with synchronous Sharp processing and clear repository evidence for every assessment status |
| 2026-07-18 | Add a transparent documentation-only fixture baseline to the target fork | Give Codex a real ADR convention to follow without altering upstream source behavior |
| 2026-07-18 | Build one laptop-optimized guided web workflow | Match the product's upload → review → approve → PR path without dashboard or mobile scope |
| 2026-07-18 | Prefill prepared session assets in the competition UI | Preserve reliable media inputs while matching the product workflow |
| 2026-07-18 | Make GitHub repository URL editable and use local `gh` auth | Let users inspect their own repo without OAuth or modifying an existing working copy |
| 2026-07-18 | Use local Codex subscription auth instead of billed API access | Target developers already have Codex; local execution avoids API billing and unsafe deployment of personal credentials |
| 2026-07-18 | Use `whisper.cpp` for local transcription | Preserve a real ingestion path without transcription API billing |
| 2026-07-18 | Support and test macOS only for the MVP | Match the available environment and avoid cross-platform installer work before the deadline |
| 2026-07-18 | Make hosted mode use clearly labelled saved model results | Give judges a no-credential test path without pretending personal-subscription model calls are live |
