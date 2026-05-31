#!/usr/bin/env bash
set -euo pipefail

# ─────────────────────────────────────────────────────────────────────────────
#  WOS install script — Ubuntu 22+
#  Installs the pre-built binary, writes config, registers systemd service.
#  No developer tools required.
# ─────────────────────────────────────────────────────────────────────────────

BINARY_SRC="$(cd "$(dirname "$0")" && pwd)/bin/wos"
INSTALL_DIR="$HOME/.local/bin"
INSTALL_BIN="$INSTALL_DIR/wos"
CONFIG_DIR="$HOME/.wos"
CONFIG_FILE="$CONFIG_DIR/config.yaml"
CONFIG_TEMPLATE="$(cd "$(dirname "$0")" && pwd)/config.template.yaml"
SERVICE_SRC="$(cd "$(dirname "$0")" && pwd)/wos.service"
SERVICE_DIR="$HOME/.config/systemd/user"
SERVICE_FILE="$SERVICE_DIR/wos.service"
PORT="${PORT:-8080}"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
RESET='\033[0m'

print_header() {
  echo ""
  echo -e "${BOLD}════════════════════════════════════════════${RESET}"
  echo -e "${BOLD}  WOS — Work Operating System  ·  Setup${RESET}"
  echo -e "${BOLD}════════════════════════════════════════════${RESET}"
  echo ""
}

print_step() { echo -e "  ${CYAN}▸${RESET} $1"; }
print_ok()   { echo -e "  ${GREEN}✓${RESET} $1"; }
print_warn() { echo -e "  ${YELLOW}⚠${RESET}  $1"; }
print_err()  { echo -e "  ${RED}✗${RESET}  $1" >&2; }

# ── Argument handling ─────────────────────────────────────────────────────────

RESET_CONFIG=false
for arg in "$@"; do
  case "$arg" in
    --reset) RESET_CONFIG=true ;;
  esac
done

print_header

# ── Check binary exists ───────────────────────────────────────────────────────

if [ ! -f "$BINARY_SRC" ]; then
  print_err "Binary not found at bin/wos."
  print_err "Ask IT to run: git pull"
  exit 1
fi

# ── Already installed check (skip if --reset) ─────────────────────────────────

if [ "$RESET_CONFIG" = false ] && [ -f "$CONFIG_FILE" ]; then
  # Check config is not a placeholder
  if ! grep -q "Your Full Name" "$CONFIG_FILE" 2>/dev/null; then
    NAME=$(grep "^  name:" "$CONFIG_FILE" 2>/dev/null | sed 's/.*name: *"\(.*\)"/\1/' | tr -d '"' | xargs)
    if [ -n "$NAME" ] && [ "$NAME" != "Your Full Name" ]; then
      echo -e "  ${GREEN}WOS is already set up for ${BOLD}$NAME${RESET}${GREEN}.${RESET}"
      echo ""
      echo "  To update the binary:   ./update.sh"
      echo "  To reconfigure:         ./install.sh --reset"
      echo ""
      exit 0
    fi
  fi
fi

# ── Interactive config collection ─────────────────────────────────────────────

echo -e "  ${CYAN}Your details stay on this machine only. WOS is local-only.${RESET}"
echo ""

collect_config() {
  # Full name
  while true; do
    read -rp "  Your full name: " INPUT_NAME
    INPUT_NAME=$(echo "$INPUT_NAME" | xargs)
    if [ -z "$INPUT_NAME" ]; then
      print_warn "Name cannot be empty. Please try again."
    elif [ "$INPUT_NAME" = "Your Full Name" ]; then
      print_warn "Please enter your actual name."
    else
      break
    fi
  done

  # Work email
  while true; do
    read -rp "  Your work email: " INPUT_EMAIL
    INPUT_EMAIL=$(echo "$INPUT_EMAIL" | xargs)
    if [ -z "$INPUT_EMAIL" ]; then
      print_warn "Email cannot be empty. Please try again."
    elif [[ "$INPUT_EMAIL" != *"@"* ]]; then
      print_warn "Enter a valid email address (must contain @)."
    elif [ "$INPUT_EMAIL" = "your.email@company.com" ]; then
      print_warn "Please enter your actual email address."
    else
      break
    fi
  done

  # Manager name
  while true; do
    read -rp "  Your manager's full name: " INPUT_MANAGER
    INPUT_MANAGER=$(echo "$INPUT_MANAGER" | xargs)
    if [ -z "$INPUT_MANAGER" ]; then
      print_warn "Manager name cannot be empty. Please try again."
    else
      break
    fi
  done

  # Joined date
  while true; do
    read -rp "  Date you joined the company (YYYY-MM-DD, e.g. 2024-03-01): " INPUT_JOINED
    INPUT_JOINED=$(echo "$INPUT_JOINED" | xargs)
    if [ -z "$INPUT_JOINED" ]; then
      print_warn "Joined date cannot be empty. Please try again."
    elif ! echo "$INPUT_JOINED" | grep -qE '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'; then
      print_warn "Use the format YYYY-MM-DD (e.g. 2024-03-01)."
    elif ! date -d "$INPUT_JOINED" >/dev/null 2>&1; then
      print_warn "That doesn't look like a real date. Try again."
    elif [ "$(date -d "$INPUT_JOINED" +%s)" -gt "$(date +%s)" ]; then
      print_warn "Joined date cannot be in the future."
    else
      break
    fi
  done

  # Confirmation
  echo ""
  echo -e "  ${BOLD}Please confirm your details:${RESET}"
  echo "  ────────────────────────────────────────────"
  echo "  Name:    $INPUT_NAME"
  echo "  Email:   $INPUT_EMAIL"
  echo "  Manager: $INPUT_MANAGER"
  echo "  Joined:  $INPUT_JOINED"
  echo "  ────────────────────────────────────────────"
  echo ""
  read -rp "  Is this correct? [Y/n]: " CONFIRM
  CONFIRM=$(echo "$CONFIRM" | xargs | tr '[:upper:]' '[:lower:]')
  if [ "$CONFIRM" = "n" ] || [ "$CONFIRM" = "no" ]; then
    echo ""
    print_warn "Let's try again."
    echo ""
    collect_config
    return
  fi
}

collect_config

# ── Write config ──────────────────────────────────────────────────────────────

print_step "Writing config…"
mkdir -p "$CONFIG_DIR"

# Extract the leave_policy block from config.template.yaml
LEAVE_BLOCK=$(awk '/^# ═+$/{found++} found>=2{print}' "$CONFIG_TEMPLATE")

# Escape values for safe YAML embedding
yaml_escape() { echo "$1" | sed 's/"/\\"/g'; }

cat > "$CONFIG_FILE" <<EOF
# Generated by WOS install.sh — do not edit the leave_policy section below.

employee:
  name:    "$(yaml_escape "$INPUT_NAME")"
  email:   "$(yaml_escape "$INPUT_EMAIL")"
  manager: "$(yaml_escape "$INPUT_MANAGER")"
  joined:  "$INPUT_JOINED"

$LEAVE_BLOCK
EOF

print_ok "Config saved to $CONFIG_FILE"

# ── Install binary ────────────────────────────────────────────────────────────

print_step "Installing binary…"
mkdir -p "$INSTALL_DIR"
cp "$BINARY_SRC" "$INSTALL_BIN"
chmod +x "$INSTALL_BIN"
print_ok "Binary installed to $INSTALL_BIN"

# Ensure ~/.local/bin is in PATH
if ! echo "$PATH" | grep -q "$INSTALL_DIR"; then
  SHELL_RC="$HOME/.bashrc"
  [ -f "$HOME/.zshrc" ] && SHELL_RC="$HOME/.zshrc"
  EXPORT_LINE="export PATH=\"\$HOME/.local/bin:\$PATH\""
  if ! grep -qF "$EXPORT_LINE" "$SHELL_RC" 2>/dev/null; then
    echo "" >> "$SHELL_RC"
    echo "# Added by WOS installer" >> "$SHELL_RC"
    echo "$EXPORT_LINE" >> "$SHELL_RC"
  fi
  # Also add to ~/.profile for login shells
  if ! grep -qF "$EXPORT_LINE" "$HOME/.profile" 2>/dev/null; then
    echo "" >> "$HOME/.profile"
    echo "$EXPORT_LINE" >> "$HOME/.profile"
  fi
  export PATH="$INSTALL_DIR:$PATH"
  print_ok "Added $INSTALL_DIR to PATH"
fi

# ── Install systemd service ───────────────────────────────────────────────────

SKIP_SERVICE=false
if ! systemctl --user status >/dev/null 2>&1 && ! systemctl --user list-units >/dev/null 2>&1; then
  print_warn "systemd user services unavailable — WOS will not start automatically."
  print_warn "Start it manually with: $INSTALL_BIN"
  SKIP_SERVICE=true
fi

if [ "$SKIP_SERVICE" = false ]; then
  print_step "Installing systemd service…"
  mkdir -p "$SERVICE_DIR"
  cp "$SERVICE_SRC" "$SERVICE_FILE"
  systemctl --user daemon-reload
  systemctl --user enable wos 2>/dev/null || true
  systemctl --user restart wos
  # Allow service to persist after logout
  loginctl enable-linger "$USER" 2>/dev/null || true
  print_ok "Service installed and started"
fi

# ── Wait for WOS to be ready ──────────────────────────────────────────────────

print_step "Waiting for WOS to start…"
READY=false
for i in $(seq 1 15); do
  if curl -sf "http://localhost:$PORT" -o /dev/null 2>/dev/null; then
    READY=true
    break
  fi
  sleep 1
done

echo ""
echo -e "${BOLD}════════════════════════════════════════════════════════${RESET}"
if [ "$READY" = true ]; then
  echo -e "  ${GREEN}${BOLD}WOS is ready, $INPUT_NAME!${RESET}"
  echo ""
  echo "  Opening your browser…"
  xdg-open "http://localhost:$PORT" 2>/dev/null || true
else
  echo -e "  ${YELLOW}${BOLD}WOS is starting up.${RESET}"
  echo ""
  echo "  If it does not open automatically, visit:"
  echo -e "  ${CYAN}http://localhost:$PORT${RESET}"
fi
echo ""
echo "  Next step: connect your GitHub account."
echo "  See README.md → \"Creating your GitHub PAT\""
echo -e "${BOLD}════════════════════════════════════════════════════════${RESET}"
echo ""
