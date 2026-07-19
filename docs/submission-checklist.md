# Build Week submission checklist

Deadline: **Tuesday, July 21, 2026 at 5:00 PM PT**.

## Verified

- [x] Installable Codex plugin and repo marketplace validate.
- [x] Clean temporary marketplace discovery and installation pass.
- [x] Installed plugin appears in the real Codex `$` picker as both plugin and skill.
- [x] GPT-5.6 Terra accepts real image attachments with strict structured output.
- [x] Real read-only assessment works against the pinned target commit.
- [x] Replay is deterministic; saved model outputs and referenced visual evidence files are hash-checked.
- [x] Primary and secondary fixtures collectively demonstrate all four repository statuses.
- [x] Secondary fixture proves the compiler is not hardcoded to the primary scenario.
- [x] Documentation-only publication guard is tested against a real local Git remote.
- [x] macOS dependencies and subscription-only setup are documented.

## Required before submission

- [x] Upgrade the globally installed Codex CLI to 0.144.6 or newer.
- [ ] Create/publicize the submission repository and test remote marketplace installation.
- [ ] Create the prepared target fork and record its URL.
- [ ] Record the staged primary session and final board photo using `demo/image-pipeline/README.md`.
- [ ] Run live ingestion, reconstruction, Gate 1, repository assessment, documentation, and Gate 2 end to end.
- [ ] Open and inspect one real docs-only demo PR; do not merge it.
- [ ] Confirm no session media or `.design-record/` artifacts appear in that PR.
- [ ] Record a public voiceover demo no longer than three minutes.
- [ ] Show installation, explicit `$recover-design-record:recover-design-record` `[Skill]` invocation, GPT-5.6 use, both gates, repository conflict, Mermaid/ADR, and PR boundary.
- [ ] Upload to YouTube and test the public link in an incognito window.
- [ ] Run `/feedback` in the primary Codex development session and save the returned Session ID.
- [ ] Create Devpost entry, select Developer Tools, add public repo/demo links, disclose staged fixture, and document existing versus Build Week work.
- [ ] Submit rather than leave the entry as a draft.

## Final commands

```bash
npm test
uv run --with pyyaml python \
  "$HOME/.codex/skills/.system/plugin-creator/scripts/validate_plugin.py" \
  plugins/recover-design-record
codex plugin marketplace add OWNER/REPOSITORY
codex plugin add recover-design-record@recover-design-record-local
```

Inside the prepared target repository:

```text
$recover-design-record:recover-design-record --replay image-pipeline
```
