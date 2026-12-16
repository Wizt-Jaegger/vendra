<p align="center">
  <img src="Frontend/frontend/public/app-logo.png" alt="Vendra Logo" width="128" height="128" />
</p>

<h1 align="center">Vendra</h1>

<p align="center">
  Open-source, offline-first cross-platform Point of Sale (POS) and store management desktop suite built with Electron, React, Node.js, and native SQLite.
</p>

---

## Overview

**Vendra** is a self-contained, white-label desktop POS application designed to run smoothly offline on a single workstation or across a local network (LAN) without external cloud dependencies.

### Operating Modes

All three modes ship inside the same application:

1. **Standalone** — Runs an embedded local Node.js + SQLite backend bound to `127.0.0.1` for single-machine shops.
2. **LAN Server** — Runs the embedded backend on the local network (`0.0.0.0`) and announces itself over UDP so client terminals can discover and connect automatically.
3. **LAN Client Terminal** — Lightweight, unbranded terminal that discovers Vendra LAN servers (or connects manually by `IP:port`), monitors server health via heartbeat, and clears session/cache state automatically on disconnect.

Each Standalone or LAN Server instance is isolated into its own directory and SQLite database (`vendra_<slug>_<hex>.sqlite`) via the built-in First-Run Setup Wizard, with multi-instance switching and `--profile=<name>` support.

## Key Features

- **Point of Sale & Sales Management** — Fast catalog search, barcode scanner support, cart & checkout flow, printable tickets, sales history, and detailed sale views.
- **Inventory, Products & Bundles** — Stock management, package/bundle creation, product imagery, and spreadsheet import/export (`.xlsx`, `.xml`, `.csv`).
- **Suppliers & Purchase Orders** — Supplier directory, purchase order tracking, receiving workflow, and PDF/CSV exports.
- **Reports & Analytics** — Sales metrics, financial summaries, and tax/reporting views.
- **Multi-Role User Management** — Role-based access control (`superAdmin`, `admin`, cashier/staff), JWT authentication with token revocation, and built-in user avatars.
- **White-Label Branding & Theming** — Customizable store name, logo, currency formatting, Dracula-inspired Dark Mode default, Light Mode toggle, curated surface presets, and customizable brand accent color.
- **Bilingual UI** — Full Spanish (`es`) and English (`en`) interface translations.
- **Online Backup & Restore** — One-click SQLite + assets `.backup` archive download and atomic restore.

## Tech Stack

- **Desktop Shell:** Electron 35, `electron-builder`
- **Frontend:** React 19, Vite 6, React Router 7, `lucide-react`
- **Backend:** Node.js 22+ (`node:sqlite` with WAL mode), Express, Zod, JWT, `bcryptjs`

## Project Structure

```text
.
├── Backend/
│   └── server/        # Modular Node.js + Express + native node:sqlite API
├── Frontend/
│   └── frontend/      # React 19 + Vite 6 web/desktop UI (ES/EN i18n)
├── Desktop/           # Electron 35 shell, LAN discovery, Flatpak & packaging config
└── LICENSE            # MIT License
```

## Getting Started

### Prerequisites

- **Node.js 22.5+** (required for built-in `node:sqlite`)
- **npm 10+**

### 1. Install Dependencies

```bash
npm --prefix Backend/server install
npm --prefix Frontend/frontend install
npm --prefix Desktop install
```

### 2. Run Automated Tests & Lint

```bash
npm --prefix Backend/server test
npm --prefix Desktop test
npm --prefix Frontend/frontend run lint
```

### 3. Build Frontend & Launch Desktop App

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

## Packaging Installers

All build outputs are written to `Desktop/dist-packages/`.

### Linux (AppImage & Flatpak)

```bash
npm --prefix Desktop run dist:linux
npm --prefix Desktop run dist:flatpak
```

Install the built Flatpak locally:

```bash
flatpak install --user --reinstall Desktop/dist-packages/Vendra-POS-1.0.0-x86_64.flatpak
flatpak run org.vendra.pos
```

### Windows (NSIS `.exe` Installer)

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

### macOS

```bash
npm --prefix Desktop run dist:mac
```

## License

This project is open source and available under the [MIT License](LICENSE).
