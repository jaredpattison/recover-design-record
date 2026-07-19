export function parseWhisperTranscript(output) {
  const evidence = [];

  for (const segment of output.transcription ?? []) {
    const text = String(segment.text ?? "").trim();
    if (!text) continue;
    evidence.push({
      id: `transcript-${String(evidence.length + 1).padStart(3, "0")}`,
      type: "transcript",
      startMs: Number(segment.offsets?.from ?? 0),
      endMs: Number(segment.offsets?.to ?? 0),
      speaker: "unknown",
      text,
    });
  }

  return evidence;
}
