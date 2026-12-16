import { common } from "./modules/common.js";
import { layout } from "./modules/layout.js";
import { auth } from "./modules/auth.js";
import { welcome } from "./modules/welcome.js";
import { branding } from "./modules/branding.js";
import { desktop } from "./modules/desktop.js";
import { setup } from "./modules/setup.js";
import { productos } from "./modules/productos.js";
import { ventas } from "./modules/ventas.js";
import { paquetes } from "./modules/paquetes.js";
import { pedidos } from "./modules/pedidos.js";
import { proveedores } from "./modules/proveedores.js";
import { hacienda } from "./modules/hacienda.js";
import { reportes } from "./modules/reportes.js";
import { usersAndBackup } from "./modules/usersAndBackup.js";

const buildBranch = (lang) => ({
  common: common[lang],
  layout: layout[lang],
  auth: auth[lang],
  welcome: welcome[lang],
  branding: branding[lang],
  desktop: desktop[lang],
  setup: setup[lang],
  productos: productos[lang],
  ventas: ventas[lang],
  paquetes: paquetes[lang],
  pedidos: pedidos[lang],
  proveedores: proveedores[lang],
  hacienda: hacienda[lang],
  reportes: reportes[lang],
  userAdmin: usersAndBackup[lang].userAdmin,
  backup: usersAndBackup[lang].backup,
});

/**
 * Árbol general de textos por idioma (español por defecto e inglés) ensamblado por dominio.
 */
export const dictionaries = {
  es: buildBranch("es"),
  en: buildBranch("en"),
};

/**
 * Obtiene un texto mediante ruta con puntos e interpolación de variables `{{clave}}`.
 */
export function resolveText(lang, path, params = {}) {
  const keys = path.split(".");
  let current = dictionaries[lang] || dictionaries.es;
  for (const key of keys) {
    current = current?.[key];
  }

  // Respaldo al árbol en español si falta alguna clave en inglés
  if (current === undefined && lang !== "es") {
    current = dictionaries.es;
    for (const key of keys) {
      current = current?.[key];
    }
  }

  if (typeof current !== "string") return current ?? path;

  return current.replace(/\{\{(\w+)\}\}/g, (_, token) =>
    params[token] !== undefined ? String(params[token]) : `{{${token}}}`
  );
}
