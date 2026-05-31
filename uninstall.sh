#!/usr/bin/env bash
set -euo pipefail

# ─────────────────────────────────────────────────────────────────────────────
#  WOS uninstall script
# ─────────────────────────────────────────────────────────────────────────────

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BOLD='\033[1m'
RESET='\033[0m'

print_ok()   { echo -e "  ${GREEN}✓${RESET} $1"; }
print_warn() { echo -e "  ${YELLOW}⚠${RESET}  $1"; }

echo ""
echo -e "${BOLD}  WOS Uninstall${RESET}"
echo ""

# Stop and disable service
if systemctl --user is-active wos >/dev/null 2>&1; then
  systemctl --user stop wos
  print_ok "Service stopped."
fi
if systemctl --user is-enabled wos >/dev/null 2>&1; then
  systemctl --user disable wos 2>/dev/null || true
fi
SERVICE_FILE="$HOME/.config/systemd/user/wos.service"
if [ -f "$SERVICE_FILE" ]; then
  rm -f "$SERVICE_FILE"
  systemctl --user daemon-reload 2>/dev/null || true
  print_ok "Service removed."
fi

# Remove binary
INSTALL_BIN="$HOME/.local/bin/wos"
if [ -f "$INSTALL_BIN" ]; then
  rm -f "$INSTALL_BIN"
  print_ok "Binary removed."
fi

# Offer to delete data
echo ""
read -rp "  Delete ~/.wos/ (your work history and config)? [y/N]: " CONFIRM
CONFIRM=$(echo "$CONFIRM" | xargs | tr '[:upper:]' '[:lower:]')
if [ "$CONFIRM" = "y" ] || [ "$CONFIRM" = "yes" ]; then
  rm -rf "$HOME/.wos"
  print_ok "Data deleted."
  echo ""
  echo -e "  ${GREEN}${BOLD}WOS fully removed.${RESET}"
else
  echo ""
  echo -e "  ${GREEN}${BOLD}WOS removed.${RESET}"
  print_warn "Your data is still at ~/.wos/"
  echo "  Delete it manually with: rm -rf ~/.wos/"
fi
echo ""
