import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

export async function github(...args: string[]) {
  const { stdout } = await exec("gh", ["api", ...args], { maxBuffer: Infinity });
  if (stdout) return JSON.parse(stdout);
}
