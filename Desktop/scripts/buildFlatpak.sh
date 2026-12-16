#!/usr/bin/env bash
set -euo pipefail

# Empaqueta dist-packages/linux-unpacked en un archivo .flatpak redistribuible
# utilizando el comando flatpak local y el runtime Freedesktop 25.08 instalado.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DESKTOP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
UNPACKED_DIR="${DESKTOP_DIR}/dist-packages/linux-unpacked"
OUT_DIR="${DESKTOP_DIR}/dist-packages"
BUILD_DIR="${OUT_DIR}/flatpak-build"
REPO_DIR="${OUT_DIR}/flatpak-repo"
APP_ID="org.vendra.pos"
RUNTIME_VER="25.08"
APP_VERSION="$(node -e "console.log(JSON.parse(require('node:fs').readFileSync('${DESKTOP_DIR}/package.json','utf8')).version)")"
BUNDLE_PATH="${OUT_DIR}/Vendra-POS-${APP_VERSION}-x86_64.flatpak"

# Limitar hilos XZ para evitar picos altos de memoria RAM durante la compresión del bundle.
export XZ_DEFAULTS="${XZ_DEFAULTS:--T2}"

if [ ! -d "${UNPACKED_DIR}" ]; then
  echo "Error: no existe ${UNPACKED_DIR}. Ejecuta primero npm --prefix Desktop run dist:linux."
  exit 1
fi

rm -rf "${BUILD_DIR}" "${REPO_DIR}" "${BUNDLE_PATH}"

flatpak build-init \
  "${BUILD_DIR}" \
  "${APP_ID}" \
  "org.freedesktop.Sdk" \
  "org.freedesktop.Platform" \
  "${RUNTIME_VER}"

mkdir -p \
  "${BUILD_DIR}/files/vendra" \
  "${BUILD_DIR}/files/bin" \
  "${BUILD_DIR}/files/share/applications" \
  "${BUILD_DIR}/files/share/icons/hicolor/512x512/apps"

cp -a "${UNPACKED_DIR}/." "${BUILD_DIR}/files/vendra/"
cp "${DESKTOP_DIR}/build/icon.png" "${BUILD_DIR}/files/share/icons/hicolor/512x512/apps/${APP_ID}.png"

cat > "${BUILD_DIR}/files/bin/vendra-pos" <<'EOF'
#!/usr/bin/env bash
exec /app/vendra/vendra-desktop \
  --no-sandbox \
  --ozone-platform-hint=auto \
  --enable-wayland-ime \
  "$@"
EOF
chmod 0755 "${BUILD_DIR}/files/bin/vendra-pos"

cat > "${BUILD_DIR}/files/share/applications/${APP_ID}.desktop" <<'EOF'
[Desktop Entry]
Name=Vendra POS
Comment=White-label Desktop POS and Store Management Suite
Exec=vendra-pos
Icon=org.vendra.pos
Type=Application
Categories=Office;Finance;
Terminal=false
EOF

flatpak build-finish \
  --command=vendra-pos \
  --share=ipc \
  --share=network \
  --socket=wayland \
  --socket=fallback-x11 \
  --socket=pulseaudio \
  --device=dri \
  --talk-name=org.freedesktop.portal.Desktop \
  "${BUILD_DIR}"

flatpak build-export "${REPO_DIR}" "${BUILD_DIR}"
flatpak build-bundle "${REPO_DIR}" "${BUNDLE_PATH}" "${APP_ID}"

rm -rf "${BUILD_DIR}" "${REPO_DIR}"
ls -lh "${BUNDLE_PATH}"
