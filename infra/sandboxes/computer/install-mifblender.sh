#!/usr/bin/env bash
# MifBlender (github.com/mifsopo1/MifBlender): the mifblender-mcp server and its MifBridge add-on
# for a headless Blender. Run by install-3d-studio.sh for the computer image; an operator can also
# run it on the API and worker host (where stdio MCP servers run) once Blender is installed there.
#
# Installs the unmodified PyPI package into its own venv (its licence forbids publishing changed
# copies) and adds two small scripts:
#   /opt/mcp/bin/mifblender-mcp       the stdio MCP server; starts its own headless Blender per
#                                     connection (per user), stopped when the server exits
#   /opt/mcp/bin/mifblender-headless  blender --background with the add-on serving 127.0.0.1:8792
# The add-on is loaded straight from the installed package at start, so nothing depends on a
# user's Blender preferences, and run_python stays off unless MIFBLENDER_ALLOW_RUN_PYTHON=1.
set -euo pipefail

MIFBLENDER_VERSION="${MIFBLENDER_VERSION:-1.5.4}"
VENV=/opt/mcp/mifblender-venv
BIN=/opt/mcp/bin

python3 -m venv "$VENV"
"$VENV/bin/pip" install --no-cache-dir "mifblender-mcp==${MIFBLENDER_VERSION}"
"$VENV/bin/mifblender-mcp" --version
mkdir -p "$BIN"

cat >"$BIN/mifblender-headless" <<'LAUNCHER'
#!/usr/bin/env bash
# Headless Blender serving the MifBlender add-on on 127.0.0.1:$MIF_BLENDER_PORT (default 8792).
# Blocks while it serves. The add-on reads the token from MIF_BLENDER_TOKEN, else the per-user
# file ~/.mifbridge/blender_token that mifblender-mcp reads too, so run both as the same user.
set -euo pipefail
export MIF_BLENDER_PORT="${MIF_BLENDER_PORT:-8792}"
export MIFBLENDER_ADDON_DIR="${MIFBLENDER_ADDON_DIR:-$(/opt/mcp/mifblender-venv/bin/python -c \
  'import os, mifblender_mcp; print(os.path.join(os.path.dirname(mifblender_mcp.__file__), "blender-addon"))')}"
exec "${BLENDER_BIN:-blender}" --background --python-exit-code 1 --python-expr '
import os, sys
import addon_utils, bpy
sys.path.insert(0, os.environ["MIFBLENDER_ADDON_DIR"])
mod = addon_utils.enable("MifBlender", default_set=True, persistent=True)
if mod is None:
    raise SystemExit("MifBlender add-on did not load")
prefs = bpy.context.preferences.addons["MifBlender"].preferences
prefs.allow_run_python = os.environ.get("MIFBLENDER_ALLOW_RUN_PYTHON") == "1"
print("[mifblender-headless] add-on %s, run_python %s, port %s" % (".".join(map(str, mod.bl_info["version"])),
      "on" if prefs.allow_run_python else "off", os.environ["MIF_BLENDER_PORT"]), flush=True)
mod.serve_forever(port=int(os.environ["MIF_BLENDER_PORT"]))
'
LAUNCHER

cat >"$BIN/mifblender-mcp" <<'WRAPPER'
#!/usr/bin/env bash
# MifBlender's stdio MCP server. ALLORA starts one of these per user connection, so by default
# each one gets its OWN headless Blender: a free port, a fresh token file and a private working
# directory, so two users never share (or see) one scene. The Blender is stopped when the MCP
# server exits. MIFBLENDER_SHARED=1 keeps the old single shared Blender on $MIF_BLENDER_PORT.
# Arguments such as `setup` or `--version` pass through. Stdout belongs to the MCP protocol.
set -euo pipefail
REAL=/opt/mcp/mifblender-venv/bin/mifblender-mcp
PY=/opt/mcp/mifblender-venv/bin/python
export MIF_TOOL_PACKS="${MIF_TOOL_PACKS:-lean}" MIF_HINTS="${MIF_HINTS:-off}"
[ "$#" -gt 0 ] && exec "$REAL" "$@"
listening() {
  "$PY" -c 'import os, socket, sys
s = socket.socket(); s.settimeout(0.5)
sys.exit(s.connect_ex(("127.0.0.1", int(os.environ["MIF_BLENDER_PORT"]))))'
}
wait_up() {
  for _ in $(seq 1 "${MIFBLENDER_START_TIMEOUT:-90}"); do listening && return 0; sleep 1; done
  echo "mifblender-mcp: headless Blender did not start; see $1" >&2
}

if [ "${MIFBLENDER_SHARED:-0}" = 1 ]; then
  export MIF_BLENDER_PORT="${MIF_BLENDER_PORT:-8792}"
  if ! listening; then
    log="${MIFBLENDER_LOG:-${TMPDIR:-/tmp}/mifblender-headless.log}"
    setsid /opt/mcp/bin/mifblender-headless </dev/null >>"$log" 2>&1 &
    wait_up "$log"
  fi
  exec "$REAL"
fi

# One Blender per connection.
session="$(mktemp -d "${MIFBLENDER_SESSIONS_DIR:-${TMPDIR:-/tmp}}/mifblender.XXXXXX")"
chmod 700 "$session"
export MIF_BLENDER_PORT="$("$PY" -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
export MIF_BLENDER_TOKEN_FILE="$session/blender_token"
"$PY" -c 'import secrets; print(secrets.token_hex(24))' >"$MIF_BLENDER_TOKEN_FILE"
chmod 600 "$MIF_BLENDER_TOKEN_FILE"
unset MIF_BLENDER_TOKEN
log="$session/blender.log"
( cd "$session" && exec /opt/mcp/bin/mifblender-headless ) </dev/null >>"$log" 2>&1 &
blender_pid=$!
cleanup() {
  kill "$blender_pid" 2>/dev/null || true
  for _ in 1 2 3 4 5; do kill -0 "$blender_pid" 2>/dev/null || break; sleep 1; done
  kill -9 "$blender_pid" 2>/dev/null || true
  [ "${MIFBLENDER_KEEP_SESSION:-0}" = 1 ] || rm -rf "$session"
}
trap cleanup EXIT
trap 'exit 143' TERM INT HUP
wait_up "$log"
cd "$session"
"$REAL" &
server_pid=$!
wait "$server_pid"
WRAPPER

chmod 755 "$BIN/mifblender-headless" "$BIN/mifblender-mcp"
chmod -R a+rX /opt/mcp

# Check that the add-on loads in this Blender (without serving). MifBlender needs Blender 3.6 or
# newer; an older one (Debian's package on arm64) is reported and left alone.
if [ "${MIFBLENDER_VERIFY:-1}" = 1 ] && command -v "${BLENDER_BIN:-blender}" >/dev/null; then
  addon_dir="$("$VENV/bin/python" -c 'import os, mifblender_mcp; print(os.path.join(os.path.dirname(mifblender_mcp.__file__), "blender-addon"))')"
  MIFBLENDER_ADDON_DIR="$addon_dir" "${BLENDER_BIN:-blender}" --background --factory-startup \
    --python-exit-code 1 --python-expr '
import os, sys
import addon_utils, bpy
if bpy.app.version < (3, 6, 0):
    print("[mifblender] Blender %s is older than 3.6: MifBlender needs a newer Blender" % bpy.app.version_string)
    sys.exit(0)
sys.path.insert(0, os.environ["MIFBLENDER_ADDON_DIR"])
mod = addon_utils.enable("MifBlender", default_set=True)
assert mod is not None, "MifBlender add-on did not load"
print("[mifblender] add-on", ".".join(map(str, mod.bl_info["version"])), "loads in Blender", bpy.app.version_string)
'
fi
