# Recover Design Record

**Recover decisions lost after whiteboard sessions.**

Recover Design Record is an installable Codex plugin for physical software-architecture sessions. It combines timestamped conversation, evolving whiteboard imagery, and repository evidence to produce a human-reviewed Mermaid diagram and ADR, then opens a documentation-only PR after explicit approval.

It is not a generic meeting summary. Transcript alone cannot resolve “move this behind the queue.” Board imagery alone cannot establish whether that relationship was accepted. GPT-5.6 combines both; Codex then checks reviewed intent against the codebase.

## Product flow

```text
session video + board photos
  -> local FFmpeg + whisper.cpp
  -> GPT-5.6 Terra reconstruction
  -> semantic review and approval
  -> read-only Codex repository assessment
  -> deterministic Mermaid + ADR
  -> exact diff review and approval
  -> GitHub documentation PR
```

Codex conversation is the interaction UI. Mermaid and ADR are the result UI. Git diff and GitHub PR are the review UI.

## Status

Build Week MVP. Supported and tested on macOS only.

[Watch the 2:15 Build Week demo](https://youtu.be/roRfLU9C-0k). The video and prepared replay clearly disclose their staged, hash-checked sample evidence.

## Requirements

- macOS
- Node.js 22+
- Codex CLI 0.144.6+
- ChatGPT subscription with GPT-5.6 Terra access
- Git
- authenticated GitHub CLI
- FFmpeg
- whisper.cpp and a local Whisper model

No OpenAI API key or API billing is required.

## Install dependencies

```bash
brew install ffmpeg whisper-cpp gh
npm install -g @openai/codex@0.144.6
codex login
gh auth login
```

Download a Whisper model once:

```bash
mkdir -p "$HOME/.cache/recover-design-record"
curl -L \
  -o "$HOME/.cache/recover-design-record/ggml-base.en.bin" \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin
export WHISPER_MODEL="$HOME/.cache/recover-design-record/ggml-base.en.bin"
```

`WHISPER_MODEL` overrides automatic discovery. Without it, the plugin checks the path above and `~/.cache/whisper.cpp/`.

## Install plugin from this repository

From an existing clone:

```bash
cd /absolute/path/to/recover-design-record
codex plugin marketplace add "$PWD"
codex plugin add recover-design-record@recover-design-record-local
```

Install directly from the public repository:

```bash
codex plugin marketplace add jaredpattison/recover-design-record
codex plugin add recover-design-record@recover-design-record-local
```

Restart Codex after installation if the skill does not appear immediately.

## Run prepared replay

Replay verifies saved fixture hashes and skips nested model calls. It still exercises validation, documentation compilation, and approval boundaries.

```bash
git clone https://github.com/activenode/supabase-nextjs-image-api.git /tmp/image-api-demo
cd /tmp/image-api-demo
git checkout a3b818a98cf41ee0e8925ad4f3e4454c45dd7b02
codex
```

Inside Codex, type `$`, search for `recover`, and select **Recover Design Record [Skill]** rather than the similarly named `[Plugin]` entry. Codex inserts the namespaced skill token; invoke:

```text
$recover-design-record:recover-design-record --replay image-pipeline
```

Replay output is labelled `saved`. It writes a proposed ADR locally and stops before publication.

## Run live

Start Codex from the repository discussed during the session:

```bash
cd /path/to/target-repository
codex
```

Select **Recover Design Record [Skill]** from the `$` picker, then invoke:

```text
$recover-design-record:recover-design-record /absolute/path/session.mp4 --board /absolute/path/final-board.jpg
```

Input limits:

- MP4 or MOV
- five minutes maximum
- zero to two JPEG/PNG board photos

On the first run in a repository, Codex may request narrowly scoped permission to add `.design-record/` to `.git/info/exclude`; this changes no tracked file.

The skill guides two separate approvals:

1. **Semantic Approval** — confirm reconstructed design meaning.
2. **Publication Approval** — confirm exact docs-only diff, remote, branches, commit, push, and PR.

It never merges.

## What GPT-5.6 does

A dedicated isolated Codex run selects `gpt-5.6-terra`, attaches timestamped frames, supplies transcript evidence, and enforces `session-reconstruction.schema.json`. GPT-5.6 reconstructs:

- architecture nodes and relationships
- Decisions
- Proposals
- Rejected Alternatives
- Assumptions
- Unresolved Questions
- confidence and exact evidence IDs

Repository content is excluded from this stage so current code cannot contaminate reconstruction of what participants meant.

## What Codex does

After human Semantic Approval, a separate read-only Codex run checks each approved claim against the current repository. Each result is exactly one of:

- `supported`
- `contradicted`
- `not-found`
- `ambiguous`

Codex is explicitly told that zero contradictions is valid. Supported and contradicted results require verified repository-relative paths and line ranges.

Codex also follows the skill workflow, presents evidence, places deterministic documentation into repository conventions, shows the diff, and—with explicit Publication Approval—uses existing Git and `gh` authentication to open a PR.

## Trust boundaries

- Never infer consensus from silence.
- Model knowledge is not Session Evidence.
- Decisions require spoken corroboration.
- Deictic claims require transcript plus visual evidence.
- Missing implementation is not automatically contradiction.
- Untimed board photos cannot establish chronology.
- Session media stays under locally excluded `.design-record/` by default.
- Repository assessment sees only an exported snapshot of tracked files at the pinned commit—not dirty or untracked files.
- Reported file/line evidence is re-read from that pinned Git object before acceptance.
- Source-code paths fail publication validation, and publication commits do not execute repository hooks.
- Publication approval is bound to the exact documentation hash, origin URL, HEAD commit, branches, and PR title.
- Any changed file or publication target invalidates approval.
- No push or PR before explicit approval.
- No merge.

Record meetings only with participant and organization permission. Frames and transcripts sent to GPT-5.6 are processed through the user's Codex subscription; transcription runs locally.

## Project documentation

- [Product requirements](docs/PRD.md)
- [Architecture decisions](docs/adr/)
- [Primary demo fixture](demo/image-pipeline/README.md)
- [Build Week submission checklist](docs/submission-checklist.md)

## Technical structure

```text
plugins/recover-design-record/
  .codex-plugin/plugin.json
  skills/recover-design-record/
    SKILL.md
    agents/openai.yaml
    scripts/
    schemas/
    references/
    assets/
  fixtures/image-pipeline/
.agents/plugins/marketplace.json
```

Core test seams:

- `prepareSession(...) -> SessionBundle`
- `runReconstruction(...) -> SessionReconstruction`
- `validateReviewedRecord(...)`
- `runRepositoryAssessment(...) -> RepositoryAssessment`
- `compileDocumentation(bundle, record, assessment, provenance) -> { mermaid, markdown }`
- `publishDocumentation(...) -> PullRequest`

## Test

```bash
npm test
```

Validate plugin manifest with Codex's current validator:

```bash
uv run --with pyyaml python \
  "$HOME/.codex/skills/.system/plugin-creator/scripts/validate_plugin.py" \
  plugins/recover-design-record
```

Validated smoke paths:

- plugin marketplace discovery and installation in a clean temporary `CODEX_HOME`
- explicit `[Skill]` discovery in the real Codex `$` picker (the `[Plugin]` entry is not the workflow invocation)
- real FFmpeg ingestion using transcript bypass
- GPT-5.6 Terra image input with strict structured output
- read-only Codex assessment against pinned target repository
- deterministic replay with target-commit, saved-artifact, visual-evidence, and pinned-fact validation
- byte-exact deterministic documentation validation and docs-only publication guard

## Prepared scenario

Session redesigns synchronous Sharp image transformation into:

```text
object storage -> managed queue -> Sharp worker
```

Participants reject Kafka as excessive, say “move this behind the queue,” incorrectly assume Sharp already runs in a worker, float an unaccepted metadata-database proposal, and leave retries/retention unresolved. The saved semantic review explicitly excludes that proposal.

Pinned repository evidence supports that originals already live in Supabase Storage, while showing that Sharp currently runs in `loadImageSafely` and pipes output directly to the API response. This produces genuine `supported` and `contradicted` results without instructing Codex to find either.

Fixture session is staged and disclosed. Bundled replay media and stills are synthesized sample artifacts so judges can inspect and hash-check every input; repository evidence is genuine.

## Build Week and Codex collaboration

All implementation in this repository was created during Build Week. Earlier Noted and web-app concepts are preserved under `docs/archive/` to show product evolution.

Codex accelerated:

- current plugin-format scaffolding and validation
- local media-ingestion implementation and TDD coverage
- repository-aware workflow exploration

Human decisions included:

- pivoting away from generic AI notes
- narrowing to physical architecture sessions
- replacing custom UI with native Codex interaction
- separating semantic and publication approvals
- using four non-forcing repository statuses
- preventing Codex from reinterpreting approved session truth
- requiring deterministic docs-only output and content-bound approval

The final Devpost entry records the primary `/feedback` Session ID used for the Build Week submission.

## Submission test path

Judges need no API key:

1. Install plugin.
2. Clone pinned target repository.
3. Invoke replay mode.
4. Review recovered decision, repository conflict, Mermaid, ADR, and publication boundary.

Live reconstruction requires only Codex subscription access already used for Build Week.

## License

[MIT](LICENSE)
