#!/usr/bin/env bash
set -euo pipefail

# ─────────────────────────────────────────────────────────────────────────────
#  WOS update script — replaces binary only, preserves config and data.
# ─────────────────────────────────────────────────────────────────────────────

BINARY_SRC="$(cd "$(dirname "$0")" && pwd)/bin/wos"
INSTALL_BIN="$HOME/.local/bin/wos"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BOLD='\033[1m'
RESET='\033[0m'

print_ok()   { echo -e "  ${GREEN}✓${RESET} $1"; }
print_warn() { echo -e "  ${YELLOW}⚠${RESET}  $1"; }
print_err()  { echo -e "  ${RED}✗${RESET}  $1" >&2; }

echo ""
echo -e "${BOLD}  WOS Update${RESET}"
echo ""

# ── Checks ────────────────────────────────────────────────────────────────────

if [ ! -f "$INSTALL_BIN" ]; then
  print_err "WOS is not installed. Run ./install.sh first."
  exit 1
fi

if [ ! -f "$BINARY_SRC" ]; then
  print_err "No binary found in bin/wos. Run: git pull"
  exit 1
fi

# ── Compare checksums ─────────────────────────────────────────────────────────

NEW_SUM=$(sha256sum "$BINARY_SRC" | awk '{print $1}')
OLD_SUM=$(sha256sum "$INSTALL_BIN" | awk '{print $1}')

if [ "$NEW_SUM" = "$OLD_SUM" ]; then
  print_ok "WOS is already up to date."
  echo ""
  exit 0
fi

# ── Update ────────────────────────────────────────────────────────────────────

cp "$BINARY_SRC" "$INSTALL_BIN"
chmod +x "$INSTALL_BIN"
print_ok "Binary updated."

if systemctl --user is-active wos >/dev/null 2>&1; then
  systemctl --user restart wos
  print_ok "Service restarted."
fi

echo ""
echo -e "  ${GREEN}${BOLD}WOS updated.${RESET}"
echo "  Your config and data are unchanged."
echo "  Running at http://localhost:${PORT:-8080}"
echo ""
