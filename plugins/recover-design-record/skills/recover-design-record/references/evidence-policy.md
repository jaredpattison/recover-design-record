# Evidence policy

- Transcript evidence requires stable ID, start/end timestamp, and exact text.
- Frame evidence requires stable ID, timestamp, local path, and SHA-256 content hash.
- Untimed board photos require a stable ID, local path, and SHA-256 content hash; they improve legibility but cannot establish chronology.
- Decisions require explicit spoken corroboration.
- Deictic claims require both transcript and visual evidence.
- Model knowledge and repository content are never Session Evidence.
- Repository assessment reads an exported snapshot of tracked files at the pinned commit; dirty and untracked files are excluded.
- Repository Facts require pinned commit, repository-relative path, and a line range revalidated against the pinned Git object.
