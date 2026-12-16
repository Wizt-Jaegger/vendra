<p align="center">
  <img src="Frontend/frontend/public/app-logo.png" alt="Vendra Logo" width="128" height="128" />
</p>

<h1 align="center">Vendra</h1>

<p align="center">
  <a href="#español">Español</a> · <a href="#english">English</a>
</p>

<p align="center">
  Suite de Punto de Venta (POS) y gestión de tienda de código abierto, multiplataforma y offline-first, construida con Electron, React, Node.js y SQLite nativo.<br />
  <em>Open-source, offline-first cross-platform Point of Sale (POS) and store management desktop suite built with Electron, React, Node.js, and native SQLite.</em>
</p>

---

<a id="español"></a>

## Español

### Descripción General

**Vendra** es una aplicación de escritorio de punto de venta (POS) y administración de marca blanca, diseñada para funcionar sin conexión a internet en un solo equipo o en red local (LAN) sin depender de servicios externos en la nube.

### Modos de Operación

Los tres modos vienen integrados en la misma aplicación:

1. **Independiente (Standalone)** — Ejecuta un servidor local embebido de Node.js + SQLite en `127.0.0.1` para negocios con una sola computadora.
2. **Servidor LAN** — Ejecuta el backend embebido en la red local (`0.0.0.0`) y se anuncia automáticamente vía UDP para que las terminales cliente lo detecten sin configuración compleja.
3. **Terminal Cliente LAN** — Terminal ligera y sin marca propia que descubre servidores Vendra en la red local (o se conecta manualmente por `IP:puerto`), monitorea el estado del servidor mediante heartbeat y limpia sesión y caché automáticamente al desconectarse.

Cada instancia Independiente o Servidor LAN queda completamente aislada en su propio directorio y base de datos SQLite (`vendra_<slug>_<hex>.sqlite`) mediante el asistente de configuración inicial, con selector de instancias y soporte para `--profile=<nombre>`.

### Características Principales

- **Punto de Venta y Ventas** — Búsqueda rápida de catálogo, soporte para escáner de código de barras, carrito y cobro, tickets imprimibles, historial y detalle de ventas.
- **Inventario, Productos y Paquetes** — Control de existencias, creación de paquetes/combos, imágenes de productos e importación/exportación de hojas de cálculo (`.xlsx`, `.xml`, `.csv`).
- **Proveedores y Pedidos** — Catálogo de proveedores, seguimiento de pedidos de compra, recepción de mercancía y exportación en PDF/CSV.
- **Reportes y Analítica** — Métricas de ventas, resúmenes financieros y vistas de reportes fiscales.
- **Gestión de Usuarios por Roles** — Control de acceso basado en roles (`superAdmin`, `admin`, cajero/personal), autenticación JWT con revocación de tokens y avatares integrados.
- **Marca Blanca y Temas** — Nombre de tienda, logotipo, formato de moneda, tema oscuro estilo Dracula por defecto, cambio rápido a modo claro, presets de superficie y color de marca personalizable.
- **Interfaz Bilingüe** — Traducción completa al español (`es`) e inglés (`en`).
- **Respaldo y Restauración en Línea** — Descarga de respaldo `.backup` (SQLite + archivos) y restauración atómica con un clic.

### Tecnologías

- **Aplicación de Escritorio:** Electron 35, `electron-builder`
- **Frontend:** React 19, Vite 6, React Router 7, `lucide-react`
- **Backend:** Node.js 22+ (`node:sqlite` en modo WAL), Express, Zod, JWT, `bcryptjs`

### Estructura del Proyecto

```text
.
├── Backend/
│   └── server/        # API modular en Node.js + Express + node:sqlite nativo
├── Frontend/
│   └── frontend/      # Interfaz React 19 + Vite 6 (i18n ES/EN)
├── Desktop/           # Contenedor Electron 35, descubrimiento LAN, Flatpak y empaquetado
└── LICENSE            # Licencia MIT
```

### Primeros Pasos

#### Requisitos

- **Node.js 22.5+** (requerido para el módulo integrado `node:sqlite`)
- **npm 10+**

#### 1. Instalar Dependencias

```bash
npm --prefix Backend/server install
npm --prefix Frontend/frontend install
npm --prefix Desktop install
```

#### 2. Ejecutar Pruebas y Linter

```bash
npm --prefix Backend/server test
npm --prefix Desktop test
npm --prefix Frontend/frontend run lint
```

#### 3. Compilar Frontend y Ejecutar en Modo Desarrollo

```bash
npm --prefix Desktop run build:frontend

# Iniciar en modo Independiente (Standalone)
npm --prefix Desktop run start:standalone

# O iniciar como Servidor LAN / Terminal Cliente LAN
npm --prefix Desktop run start:server
npm --prefix Desktop run start:client
```

Para ejecutar múltiples instancias aisladas al mismo tiempo en el mismo equipo (por ejemplo, probar Servidor LAN + Cliente localmente):

```bash
DESKTOP_PROFILE=server npm --prefix Desktop run start:server
DESKTOP_PROFILE=client npm --prefix Desktop run start:client
```

### Empaquetado de Instaladores

Todos los instaladores generados se guardan en `Desktop/dist-packages/`.

#### Linux (AppImage y Flatpak)

```bash
npm --prefix Desktop run dist:linux
npm --prefix Desktop run dist:flatpak
```

Instalar el Flatpak generado localmente:

```bash
flatpak install --user --reinstall Desktop/dist-packages/Vendra-POS-1.0.0-x86_64.flatpak
flatpak run org.vendra.pos
```

#### Windows (Instalador NSIS `.exe`)

En Windows:

```bash
npm --prefix Desktop run dist:win
```

Desde Linux (usando Podman sin instalar Wine en el sistema anfitrión):

```bash
npm --prefix Desktop run build:frontend
podman run --rm --security-opt label=disable \
  -v "$PWD:/project" -w /project/Desktop \
  docker.io/electronuserland/builder:wine \
  ./node_modules/.bin/electron-builder --win --config electron-builder.yml
```

#### macOS

```bash
npm --prefix Desktop run dist:mac
```

### Licencia

Este proyecto es software libre bajo la [Licencia MIT](LICENSE).

---

<a id="english"></a>

## English

### Overview

**Vendra** is a self-contained, white-label desktop POS application designed to run smoothly offline on a single workstation or across a local network (LAN) without external cloud dependencies.

### Operating Modes

All three modes ship inside the same application:

1. **Standalone** — Runs an embedded local Node.js + SQLite backend bound to `127.0.0.1` for single-machine shops.
2. **LAN Server** — Runs the embedded backend on the local network (`0.0.0.0`) and announces itself over UDP so client terminals can discover and connect automatically.
3. **LAN Client Terminal** — Lightweight, unbranded terminal that discovers Vendra LAN servers (or connects manually by `IP:port`), monitors server health via heartbeat, and clears session/cache state automatically on disconnect.

Each Standalone or LAN Server instance is isolated into its own directory and SQLite database (`vendra_<slug>_<hex>.sqlite`) via the built-in First-Run Setup Wizard, with multi-instance switching and `--profile=<name>` support.

### Key Features

- **Point of Sale & Sales Management** — Fast catalog search, barcode scanner support, cart & checkout flow, printable tickets, sales history, and detailed sale views.
- **Inventory, Products & Bundles** — Stock management, package/bundle creation, product imagery, and spreadsheet import/export (`.xlsx`, `.xml`, `.csv`).
- **Suppliers & Purchase Orders** — Supplier directory, purchase order tracking, receiving workflow, and PDF/CSV exports.
- **Reports & Analytics** — Sales metrics, financial summaries, and tax/reporting views.
- **Multi-Role User Management** — Role-based access control (`superAdmin`, `admin`, cashier/staff), JWT authentication with token revocation, and built-in user avatars.
- **White-Label Branding & Theming** — Customizable store name, logo, currency formatting, Dracula-inspired Dark Mode default, Light Mode toggle, curated surface presets, and customizable brand accent color.
- **Bilingual UI** — Full Spanish (`es`) and English (`en`) interface translations.
- **Online Backup & Restore** — One-click SQLite + assets `.backup` archive download and atomic restore.

### Tech Stack

- **Desktop Shell:** Electron 35, `electron-builder`
- **Frontend:** React 19, Vite 6, React Router 7, `lucide-react`
- **Backend:** Node.js 22+ (`node:sqlite` with WAL mode), Express, Zod, JWT, `bcryptjs`

### Project Structure

```text
.
├── Backend/
│   └── server/        # Modular Node.js + Express + native node:sqlite API
├── Frontend/
│   └── frontend/      # React 19 + Vite 6 web/desktop UI (ES/EN i18n)
├── Desktop/           # Electron 35 shell, LAN discovery, Flatpak & packaging config
└── LICENSE            # MIT License
```

### Getting Started

#### Prerequisites

- **Node.js 22.5+** (required for built-in `node:sqlite`)
- **npm 10+**

#### 1. Install Dependencies

```bash
npm --prefix Backend/server install
npm --prefix Frontend/frontend install
npm --prefix Desktop install
```

#### 2. Run Automated Tests & Lint

```bash
npm --prefix Backend/server test
npm --prefix Desktop test
npm --prefix Frontend/frontend run lint
```

#### 3. Build Frontend & Launch Desktop App

```bash
npm --prefix Desktop run build:frontend

# Launch in Standalone mode
npm --prefix Desktop run start:standalone

# Or launch as a LAN Server / LAN Client terminal
npm --prefix Desktop run start:server
npm --prefix Desktop run start:client
```

To run multiple isolated instances simultaneously on the same machine (for testing LAN Server + Client locally):

```bash
DESKTOP_PROFILE=server npm --prefix Desktop run start:server
DESKTOP_PROFILE=client npm --prefix Desktop run start:client
```

### Packaging Installers

All build outputs are written to `Desktop/dist-packages/`.

#### Linux (AppImage & Flatpak)

```bash
npm --prefix Desktop run dist:linux
npm --prefix Desktop run dist:flatpak
```

Install the built Flatpak locally:

```bash
flatpak install --user --reinstall Desktop/dist-packages/Vendra-POS-1.0.0-x86_64.flatpak
flatpak run org.vendra.pos
```

#### Windows (NSIS `.exe` Installer)

On Windows:

```bash
npm --prefix Desktop run dist:win
```

On Linux (using Podman without installing Wine on the host):

```bash
npm --prefix Desktop run build:frontend
podman run --rm --security-opt label=disable \
  -v "$PWD:/project" -w /project/Desktop \
  docker.io/electronuserland/builder:wine \
  ./node_modules/.bin/electron-builder --win --config electron-builder.yml
```

#### macOS

```bash
npm --prefix Desktop run dist:mac
```

### License

This project is open source and available under the [MIT License](LICENSE).
