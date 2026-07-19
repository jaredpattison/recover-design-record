const RUN_MODES = new Set(["live", "replay"]);

export function buildRunProvenance({ mode, repositoryCommit, inputHash }) {
  if (!RUN_MODES.has(mode)) throw new Error(`invalid run mode ${mode}`);
  if (!repositoryCommit) throw new Error("repository commit is required");
  if (!/^[a-f0-9]{64}$/.test(inputHash)) throw new Error("input hash must be a SHA-256 hex digest");

  return {
    mode,
    repositoryCommit,
    inputHash: `sha256:${inputHash}`,
    skillVersion: "0.1.0",
    promptVersion: "1.1.0",
    schemaVersion: "1.0.0",
    reconstructionModel: "gpt-5.6-terra",
  };
}
