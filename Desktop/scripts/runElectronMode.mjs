#!/usr/bin/env node
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DESKTOP_DIR = path.resolve(__dirname, "..");

const mode = process.argv[2] || "standalone";
const extraArgs = process.argv.slice(3);
const electronBin = path.join(
  DESKTOP_DIR,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "electron.cmd" : "electron"
);

/**
 * Lanza Electron con APP_MODE configurado de forma compatible con Windows, macOS y Linux.
 */
const child = spawn(electronBin, [".", ...extraArgs], {
  cwd: DESKTOP_DIR,
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    APP_MODE: mode,
  },
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
