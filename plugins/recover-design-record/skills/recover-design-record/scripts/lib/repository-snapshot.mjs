import { execFile as execFileCallback } from "node:child_process";
import { mkdtemp, mkdir, readdir, rm, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFile = promisify(execFileCallback);

async function removeSymlinks(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      await unlink(entryPath);
    } else if (entry.isDirectory()) {
      await removeSymlinks(entryPath);
    }
  }
}

export async function createRepositorySnapshot({ repoRoot, repositoryCommit }) {
  const container = await mkdtemp(path.join(os.tmpdir(), "recover-design-record-repository-"));
  const snapshotRoot = path.join(container, "snapshot");
  const archivePath = path.join(container, "repository.tar");

  try {
    await mkdir(snapshotRoot);
    await execFile("git", [
      "-C",
      path.resolve(repoRoot),
      "archive",
      "--format=tar",
      `--output=${archivePath}`,
      repositoryCommit,
    ]);
    await execFile("tar", ["-xf", archivePath, "-C", snapshotRoot]);
    await rm(archivePath, { force: true });
    await removeSymlinks(snapshotRoot);
    return snapshotRoot;
  } catch (error) {
    await rm(container, { recursive: true, force: true });
    throw error;
  }
}

export async function removeRepositorySnapshot(snapshotRoot) {
  await rm(path.dirname(snapshotRoot), { recursive: true, force: true });
}
