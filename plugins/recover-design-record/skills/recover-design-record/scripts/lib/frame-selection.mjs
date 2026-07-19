const VISUAL_REFERENCE = /\b(this|that|these|those|here|there|move|behind|above|below|left|right)\b/i;

function clamp(value, maximumTimeMs) {
  return Math.max(0, Math.min(Math.round(value), maximumTimeMs));
}

export function selectFrameTimes({ durationMs, transcript, intervalMs = 30_000 }) {
  if (!Number.isInteger(durationMs) || durationMs < 1) {
    throw new Error("durationMs must be a positive integer");
  }

  const maximumTimeMs = durationMs > 500 ? durationMs - 500 : durationMs - 1;
  const times = new Set([0, maximumTimeMs]);
  for (let timeMs = intervalMs; timeMs < maximumTimeMs; timeMs += intervalMs) {
    times.add(timeMs);
  }

  for (const segment of transcript) {
    if (!VISUAL_REFERENCE.test(segment.text)) continue;
    const midpoint = (segment.startMs + segment.endMs) / 2;
    times.add(clamp(midpoint - 1_000, maximumTimeMs));
    times.add(clamp(midpoint, maximumTimeMs));
    times.add(clamp(midpoint + 1_000, maximumTimeMs));
  }

  return [...times].sort((left, right) => left - right);
}
