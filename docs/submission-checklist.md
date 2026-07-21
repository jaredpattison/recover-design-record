# Build Week submission checklist

Deadline: **Tuesday, July 21, 2026 at 5:00 PM PT**.

## Technical verification

- [x] Installable Codex plugin and repository marketplace validate.
- [x] Clean temporary marketplace discovery and installation pass.
- [x] Installed plugin appears in the real Codex `$` picker as both plugin and skill.
- [x] GPT-5.6 Terra accepts real image attachments with strict structured output.
- [x] Real read-only assessment works against the pinned target commit.
- [x] Replay is deterministic; saved model outputs and referenced visual evidence files are hash-checked.
- [x] Primary and secondary fixtures collectively demonstrate all four repository statuses.
- [x] Secondary fixture proves the compiler is not hardcoded to the primary scenario.
- [x] Documentation-only publication guard is tested against a real local Git remote.
- [x] macOS dependencies and subscription-only setup are documented.
- [x] Automated suite passes: 70 tests.
- [x] Current Codex plugin validator passes.

## Submission artifacts

- [x] Public repository name and judge installation path selected: `jaredpattison/recover-design-record`.
- [x] Staged fixture and synthesized sample evidence clearly disclosed.
- [x] Prepared replay tested fresh against the pinned target repository.
- [x] `/feedback` captured from the primary Codex development thread: `019f78ef-4ad0-75f0-b0a5-3b326ffde035`.
- [x] Voiceover demo is under three minutes and explicitly covers Codex and GPT-5.6.
- [x] Clear 2:15 demo uploaded unlisted to YouTube: https://youtu.be/roRfLU9C-0k
- [x] YouTube link works in an unauthenticated browser.
- [x] Devpost project name, story, category, judge instructions, and Session ID entered.
- [x] Public repository created, pushed, and tested through remote marketplace installation: https://github.com/jaredpattison/recover-design-record
- [x] Public repository URL and YouTube URL confirmed in Devpost.
- [x] Devpost terms accepted and project submitted: https://devpost.com/software/tbd-x4pju7
- [x] Devpost My Projects page confirms **Submitted**.

## Judge commands

```bash
git clone https://github.com/activenode/supabase-nextjs-image-api.git /tmp/image-api-demo
cd /tmp/image-api-demo
git checkout a3b818a98cf41ee0e8925ad4f3e4454c45dd7b02
codex plugin marketplace add jaredpattison/recover-design-record
codex plugin add recover-design-record@recover-design-record-local
codex
```

Inside Codex, select **Recover Design Record [Skill]** and invoke:

```text
$recover-design-record:recover-design-record --replay image-pipeline
```

Replay uses disclosed, hash-checked saved model outputs and stops before publication approval.
