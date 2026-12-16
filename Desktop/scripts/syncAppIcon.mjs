#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DESKTOP_DIR = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(DESKTOP_DIR, "..");

const DESKTOP_ICON = path.join(DESKTOP_DIR, "build", "icon.png");
const FRONTEND_PUBLIC_LOGO = path.join(REPO_ROOT, "Frontend", "frontend", "public", "app-logo.png");
const WINDOWS_ICO = path.join(DESKTOP_DIR, "build", "icon.ico");

/**
 * Construye un archivo ICO válido embebiendo el PNG de 512x512 directamente
 * como respaldo multiplataforma cuando ImageMagick o Python Pillow no están instalados.
 *
 * @param {Buffer} pngBuffer - Contenido binario del archivo PNG fuente.
 * @returns {Buffer}
 */
function buildSinglePngIcoBuffer(pngBuffer) {
  const header = Buffer.alloc(6 + 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(0, 6);
  header.writeUInt8(0, 7);
  header.writeUInt8(0, 8);
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(pngBuffer.length, 14);
  header.writeUInt32LE(22, 18);
  return Buffer.concat([header, pngBuffer]);
}

/**
 * Genera Desktop/build/icon.ico en múltiples resoluciones (256, 128, 64, 48, 32, 16)
 * a partir del ícono maestro utilizando Python Pillow, ImageMagick o respaldo puro Node.
 *
 * @param {string} sourcePng - Ruta absoluta al PNG fuente de 512x512.
 * @returns {string}
 */
function generateWindowsIco(sourcePng) {
  try {
    execFileSync(
      "python3",
      [
        "-c",
        `from PIL import Image; img = Image.open(${JSON.stringify(sourcePng)}).convert("RGBA"); img.save(${JSON.stringify(WINDOWS_ICO)}, format="ICO", sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)])`,
      ],
      { stdio: "pipe" }
    );
    return "pillow";
  } catch {
    // Continuar con ImageMagick si Pillow no está disponible.
  }

  for (const bin of ["magick", "convert"]) {
    try {
      execFileSync(
        bin,
        [sourcePng, "-define", "icon:auto-resize=256,128,64,48,32,16", WINDOWS_ICO],
        { stdio: "pipe" }
      );
      return bin;
    } catch {
      // Continuar al siguiente respaldo.
    }
  }

  const pngBytes = fs.readFileSync(sourcePng);
  fs.writeFileSync(WINDOWS_ICO, buildSinglePngIcoBuffer(pngBytes));
  return "node-png-ico";
}

/**
 * Sincroniza bidireccionalmente Desktop/build/icon.png y Frontend/frontend/public/app-logo.png
 * tomando siempre la versión más reciente para evitar sobrescribir cambios del usuario,
 * y regenera Desktop/build/icon.ico.
 */
function main() {
  const hasDesktop = fs.existsSync(DESKTOP_ICON);
  const hasFrontend = fs.existsSync(FRONTEND_PUBLIC_LOGO);

  if (!hasDesktop && !hasFrontend) {
    console.error(`Error: no se encontró el ícono en ${DESKTOP_ICON} ni en ${FRONTEND_PUBLIC_LOGO}`);
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(DESKTOP_ICON), { recursive: true });
  fs.mkdirSync(path.dirname(FRONTEND_PUBLIC_LOGO), { recursive: true });

  let source = DESKTOP_ICON;
  if (!hasDesktop && hasFrontend) {
    fs.copyFileSync(FRONTEND_PUBLIC_LOGO, DESKTOP_ICON);
    source = FRONTEND_PUBLIC_LOGO;
  } else if (hasDesktop && !hasFrontend) {
    fs.copyFileSync(DESKTOP_ICON, FRONTEND_PUBLIC_LOGO);
    source = DESKTOP_ICON;
  } else {
    const desktopStat = fs.statSync(DESKTOP_ICON);
    const frontendStat = fs.statSync(FRONTEND_PUBLIC_LOGO);
    if (frontendStat.mtimeMs > desktopStat.mtimeMs) {
      fs.copyFileSync(FRONTEND_PUBLIC_LOGO, DESKTOP_ICON);
      source = FRONTEND_PUBLIC_LOGO;
    } else if (desktopStat.mtimeMs > frontendStat.mtimeMs) {
      fs.copyFileSync(DESKTOP_ICON, FRONTEND_PUBLIC_LOGO);
      source = DESKTOP_ICON;
    }
  }

  const method = generateWindowsIco(DESKTOP_ICON);
  console.log(
    `Ícono sincronizado desde ${source} -> ${DESKTOP_ICON}, ${FRONTEND_PUBLIC_LOGO} y ${WINDOWS_ICO} (${method})`
  );
}

main();
