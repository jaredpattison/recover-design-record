import { execFile as execFileCallback } from "node:child_process";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const execFile = promisify(execFileCallback);
const EXCLUDE_PATTERN = ".design-record/";

export async function ensurePrivateRunDirectory({ repoRoot }) {
  const root = path.resolve(repoRoot);
  const { stdout } = await execFile("git", ["-C", root, "rev-parse", "--git-path", "info/exclude"], {
    encoding: "utf8",
  });
  const reportedPath = stdout.trim();
  const excludePath = path.isAbsolute(reportedPath)
    ? reportedPath
    : path.resolve(root, reportedPath);

  let excludeContents = "";
  try {
    excludeContents = await readFile(excludePath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await mkdir(path.dirname(excludePath), { recursive: true });
  }

  const alreadyExcluded = excludeContents
    .split(/\r?\n/)
    .some((line) => line.trim() === EXCLUDE_PATTERN);
  if (!alreadyExcluded) {
    const prefix = excludeContents.length > 0 && !excludeContents.endsWith("\n") ? "\n" : "";
    await appendFile(excludePath, `${prefix}${EXCLUDE_PATTERN}\n`, "utf8");
  }

  const runsPath = path.join(root, ".design-record", "runs");
  await mkdir(runsPath, { recursive: true });
  return { excludePath, runsPath };
}
