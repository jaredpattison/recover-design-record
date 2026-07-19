import { readdirSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

function regularFile(candidate) {
  try {
    return statSync(candidate).isFile();
  } catch {
    return false;
  }
}

export function findWhisperModel({ explicitPath, homeDir = os.homedir() } = {}) {
  if (explicitPath) return regularFile(explicitPath) ? path.resolve(explicitPath) : null;

  const preferred = path.join(
    homeDir,
    ".cache",
    "recover-design-record",
    "ggml-base.en.bin",
  );
  if (regularFile(preferred)) return preferred;

  const whisperCache = path.join(homeDir, ".cache", "whisper.cpp");
  let candidates = [];
  try {
    candidates = readdirSync(whisperCache)
      .filter((name) => /^ggml-.+\.bin$/.test(name))
      .map((name) => path.join(whisperCache, name))
      .filter(regularFile);
  } catch {
    return null;
  }
  candidates.sort((left, right) => {
    const languagePreference = Number(!path.basename(left).includes(".en")) - Number(!path.basename(right).includes(".en"));
    return languagePreference || left.localeCompare(right);
  });
  return candidates[0] ?? null;
}
