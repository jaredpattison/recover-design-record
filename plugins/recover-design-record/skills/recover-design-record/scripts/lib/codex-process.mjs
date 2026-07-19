import { spawn } from "node:child_process";

const MAX_DIAGNOSTIC_LENGTH = 32 * 1024;

export function executeCodexRequest({ command, args, prompt }) {
  return new Promise((resolve, reject) => {
    let diagnostics = "";
    const child = spawn(command, args, { stdio: ["pipe", "pipe", "pipe"] });
    const collect = (chunk) => {
      diagnostics = `${diagnostics}${chunk}`.slice(-MAX_DIAGNOSTIC_LENGTH);
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.once("error", reject);
    child.once("close", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      const status = signal ? `signal ${signal}` : `code ${code}`;
      const detail = diagnostics.trim();
      reject(new Error(`${command} exited with ${status}${detail ? `\n${detail}` : ""}`));
    });
    child.stdin.on("error", (error) => {
      if (error.code !== "EPIPE") reject(error);
    });
    child.stdin.end(prompt);
  });
}
