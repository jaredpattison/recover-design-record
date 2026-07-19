import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { executeCodexRequest } from "./codex-process.mjs";
import { validateReconstruction } from "./reconstruction-validator.mjs";

const IMAGE_TYPES = new Set(["frame", "board-photo"]);

function evidenceManifest(bundle) {
  return bundle.evidence.map((evidence) => {
    if (evidence.type === "transcript") {
      return {
        id: evidence.id,
        type: evidence.type,
        startMs: evidence.startMs,
        endMs: evidence.endMs,
        speaker: evidence.speaker,
        text: evidence.text,
      };
    }
    return {
      id: evidence.id,
      type: evidence.type,
      ...(evidence.timeMs === undefined ? {} : { timeMs: evidence.timeMs }),
      path: evidence.path,
      sha256: evidence.sha256,
    };
  });
}

export function buildReconstructionRequest({ bundle, schemaPath, outputPath, workDir }) {
  const images = bundle.evidence.filter((evidence) => IMAGE_TYPES.has(evidence.type));
  const args = [
    "exec",
    "--ephemeral",
    "--skip-git-repo-check",
    "--ignore-user-config",
    "-s",
    "read-only",
    "-C",
    workDir,
    "-m",
    "gpt-5.6-terra",
    "--output-schema",
    schemaPath,
    "-o",
    outputPath,
  ];
  for (const image of images) args.push("-i", image.path);
  args.push("-");

  const imageMap = images
    .map((image, index) => `- ${image.id} is attached image ${index + 1}${image.timeMs === undefined ? "" : ` at ${image.timeMs}ms`}.`)
    .join("\n");

  const prompt = `Reconstruct a software architecture design session from Session Evidence only.

Do not inspect any repository. Do not use outside knowledge as evidence. Never infer consensus from silence. Classify each claim as decision, proposal, rejected-alternative, assumption, or unresolved-question. A decision needs explicit spoken corroboration. Preserve ambiguity with low confidence instead of guessing. Every node, edge, and claim must reference only supplied evidence IDs. Return only the required structured output.

Image attachment map:
${imageMap || "- No images attached."}

Session Evidence manifest:
${JSON.stringify(evidenceManifest(bundle), null, 2)}
`;

  return { command: "codex", args, prompt };
}

export async function runReconstruction({
  bundle,
  schemaPath,
  outputPath,
  workDir,
  execute = executeCodexRequest,
}) {
  await mkdir(workDir, { recursive: true });
  await mkdir(path.dirname(outputPath), { recursive: true });
  const request = buildReconstructionRequest({ bundle, schemaPath, outputPath, workDir });
  await execute(request);

  const reconstruction = JSON.parse(await readFile(outputPath, "utf8"));
  const errors = validateReconstruction(reconstruction, bundle);
  if (errors.length > 0) {
    throw new Error(`invalid session reconstruction:\n- ${errors.join("\n- ")}`);
  }
  await writeFile(outputPath, `${JSON.stringify(reconstruction, null, 2)}\n`, "utf8");
  return reconstruction;
}
