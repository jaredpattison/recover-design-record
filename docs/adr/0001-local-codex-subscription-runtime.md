# Use a local Codex subscription runtime

- Status: Accepted
- Date: 2026-07-18

## Context

The plugin needs GPT-5.6 Terra for multimodal reconstruction and Codex for repository-aware work. The Build Week MVP must not require separately billed OpenAI API access or place a developer’s personal credentials in a hosted service.

## Decision

Run the product locally on macOS through Codex CLI authenticated with the user’s ChatGPT subscription.

- FFmpeg and whisper.cpp prepare session evidence locally.
- Ephemeral Codex runs perform GPT-5.6 reconstruction and repository assessment.
- Existing local Git and GitHub CLI authentication handle publication.
- No OpenAI API key is required or stored.

## Consequences

- Users retain local control of media, repository access, and GitHub credentials.
- The product can use subscription access without separate API billing.
- Live use depends on a supported Codex version, local dependencies, and an authenticated subscription.
- The MVP is local and macOS-only rather than a hosted multi-user service.

## Alternatives rejected

- **Direct OpenAI API integration:** adds separate billing and API-key setup.
- **Hosted runtime using personal credentials:** creates an unacceptable credential and repository-access boundary for the MVP.
