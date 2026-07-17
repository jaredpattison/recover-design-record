# Noted — OpenAI Build Week Plan

## Status

Planning. Scope must fit one week and produce a complete, testable vertical slice.

## One-line pitch

Noted turns imperfect handwritten lecture notes into source-grounded review notes using the student's handwriting as an attention map.

## Product thesis

Automated note-taking removes useful cognitive work. Handwriting improves attention and retention, but handwritten notes are often incomplete, rushed, and difficult to review.

Noted keeps the student active during class. It uses what the student chose to write—not a generic summary—as evidence of what they considered important, confusing, or exam-relevant. After class, it reconstructs context around those cues from lecture audio and board or slide images.

## Target user

Student who benefits from handwriting during lectures but struggles to capture complete, legible, well-structured notes.

## Core promise

Keep the learning benefit of handwriting without accepting incomplete or illegible review material.

## Differentiation

Noted is not a lecture summarizer. The same lecture should produce different review notes for different students because their handwritten cues differ.

Three visible evidence layers:

1. **Mine** — student's original notes and emphasis
2. **Augmented** — AI-added context shown distinctly
3. **Evidence** — lecture timestamp, board image, or slide supporting each addition

## Winning demo

Use one short prerecorded lecture, its board images, and two different handwritten note pages.

1. Show rushed, incomplete handwritten notes.
2. Upload lecture recording, board images, and notes.
3. Generate polished, student-weighted review notes.
4. Show original cues preserved and AI additions in different ink.
5. Tap an addition to open its supporting timestamp or image.
6. Process second student's notes from the same lecture.
7. Show materially different output based on different attention cues.

Demo must communicate core insight within 15 seconds and fit under three minutes.

## Required MVP

### Inputs

- short lecture audio or video
- one or more handwritten-note images
- optional board, overhead, or slide images

### Processing

- transcribe lecture with timestamps
- interpret handwriting, page layout, formulas, diagrams, arrows, and shorthand
- extract student attention cues and uncertainty
- align cues with transcript segments and visual sources
- reconstruct missing context without replacing student intent
- preserve provenance and represent uncertainty honestly

### Output

- polished review document organized around student cues
- original student content visually distinguishable from AI additions
- citations linking additions to timestamps or images
- warning or confirmation request for uncertain handwriting
- exportable or shareable result

## GPT-5.6 role

GPT-5.6 must power core behavior:

- original-detail vision for handwriting, formulas, diagrams, and board images
- cross-source reasoning across notes, transcript, and visual evidence
- intent inference from terse or incomplete handwritten cues
- structured, source-grounded augmentation

Transcription may use a dedicated speech-to-text model. GPT-5.6 performs the defining fusion and reconstruction work.

## Codex role

- build most core functionality during Build Week
- preserve primary `/feedback` Codex Session ID
- document where Codex accelerated implementation
- document important human product, design, and engineering decisions

## Non-goals for MVP

- exact personalized handwriting cloning
- full course or semester management
- automatic live board capture
- collaboration or sharing network
- flashcards, quizzes, or spaced repetition
- native mobile apps
- production-scale lecture ingestion
- institution administration

## Stretch goals

Only after core flow works:

- handwriting-style profile for AI additions
- recall prompts based on student cues
- browser recording mode
- multi-page note support
- export to PDF

## Trust and safety

- require students to follow instructor and institution recording policies
- make AI-added content visually explicit
- never fabricate unsupported lecture claims
- cite every substantive augmentation
- surface uncertain handwriting instead of silently guessing
- provide deletion controls for recordings and notes

## Likely implementation shape

Initial preference: responsive web app with a narrow server-side processing pipeline.

Potential components:

- upload/record UI
- transcription adapter
- image and transcript fusion request to GPT-5.6
- validated structured output schema
- notebook renderer
- source viewer for timestamps and images
- small persistence layer or local demo fixtures

Do not lock stack until core API experiment proves GPT-5.6 can reliably align handwritten cues with lecture evidence.

## First technical spike

Before building product shell, test one representative bundle:

- 3–5 minute lecture transcript with timestamps
- one board image
- one realistic handwritten-note page

Success criteria:

- extracts most meaningful handwritten cues
- aligns each cue to correct transcript region
- distinguishes direct student content from augmentation
- produces useful additions with source references
- marks ambiguous handwriting as uncertain
- returns stable structured JSON suitable for rendering

Failure here should change scope before UI work begins.

## Acceptance criteria

- complete happy path works without manual database edits
- same lecture plus different student notes produces meaningfully different output
- every AI addition has visible provenance
- uncertain handwriting is surfaced
- result is readable on desktop and mobile
- repository includes setup instructions and sample data
- judges can test without private hardware or inaccessible accounts
- public demo video stays under three minutes

## Build sequence

1. Run multimodal alignment spike.
2. Freeze structured output contract.
3. Build upload and processing path.
4. Build notebook and evidence renderer.
5. Add second-student differentiation demo.
6. Add error, uncertainty, and deletion paths.
7. Deploy testable build.
8. Write README and Codex collaboration notes.
9. Record demo early; refine final video after validation.
10. Complete Devpost submission checklist.

## Submission checklist

- [ ] Registered on Devpost
- [ ] GPT-5.6 integrated into core flow
- [ ] Working hosted project or judge-accessible demo
- [ ] Repository shared as required
- [ ] README with setup, sample data, and architecture
- [ ] Codex collaboration and decision narrative
- [ ] Primary `/feedback` Codex Session ID saved
- [ ] Public YouTube demo under three minutes
- [ ] Demo audio explains both Codex and GPT-5.6 use
- [ ] Education track selected
- [ ] Existing vs Build Week work documented

## Open decisions

### Product

- Paper notes only for MVP, or paper plus tablet screenshots?
- Should output preserve original page layout or create a cleaner review layout?
- Should ambiguous cues interrupt generation or appear as review warnings?
- What exact lecture subject best demonstrates formulas, diagrams, and conceptual cues?

### Technical

- Audio-only input plus manual board images, or short lecture video?
- Which transcription API and timestamp granularity?
- Single GPT-5.6 fusion request or staged extraction and synthesis?
- How should source references be represented in structured output?
- What persistence is necessary for a judge-testable demo?

### Demo

- Which two contrasting student attention profiles?
- Which transformation produces strongest first 15 seconds?
- How much architecture explanation fits without weakening product story?

## Decision log

Record consequential choices here with date, decision, and reason.

| Date | Decision | Reason |
|---|---|---|
| | | |
