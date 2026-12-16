#!/usr/bin/env bash
# Optional 3D studio tools for the computer image (docker build --build-arg INSTALL_3D=1):
# headless Blender (official LTS build on amd64, Debian's package elsewhere), the Sculta CLI and
# MCP server from npm, MifBlender (install-mifblender.sh), and a small Python toolkit for mesh
# checks. Each tool stays a separate program; nothing here is linked into ALLORA. See docs/3d-studio.md.
set -euo pipefail

: "${BLENDER_VERSION:?}"
: "${BLENDER_SHA256_AMD64:?}"
: "${SCULTA_VERSION:?}"
: "${TARGETARCH:?}"
: "${MIFBLENDER_VERSION:?}"

apt-get update
# Libraries the official Blender build loads even in background mode, plus xz for its archive.
apt-get install -y --no-install-recommends \
  xz-utils libgl1 libegl1 libglu1-mesa libxi6 libxxf86vm1 libxfixes3 libxrender1 \
  libxkbcommon0 libsm6 libice6 libxrandr2 libxinerama1 libxcursor1 libdbus-1-3

if [ "$TARGETARCH" = amd64 ]; then
  series="${BLENDER_VERSION%.*}"
  archive="$(mktemp)"
  curl -fsSL "https://download.blender.org/release/Blender${series}/blender-${BLENDER_VERSION}-linux-x64.tar.xz" -o "$archive"
  echo "$BLENDER_SHA256_AMD64  $archive" | sha256sum -c -
  mkdir -p /opt/blender
  tar -xJf "$archive" -C /opt/blender --strip-components=1
  rm -f "$archive"
  ln -sf /opt/blender/blender /usr/local/bin/blender
else
  # Blender publishes no official Linux build for this architecture; Debian's is older but works
  # for headless scripting and rendering.
  apt-get install -y --no-install-recommends blender
fi
blender --version | head -n 1

npm install -g --no-audit --no-fund --ignore-scripts "sculta-3d@${SCULTA_VERSION}"
sculta --version

python3 -m venv /opt/allora/3d-venv
/opt/allora/3d-venv/bin/pip install --no-cache-dir trimesh numpy pillow pygltflib gradio_client
ln -sf /opt/allora/3d-venv/bin/python /usr/local/bin/python3d
python3d -c 'import trimesh, gradio_client; print("trimesh", trimesh.__version__)'

MIFBLENDER_VERSION="$MIFBLENDER_VERSION" bash "$(dirname "$0")/install-mifblender.sh"

chmod -R a+rX /opt/allora
rm -rf /var/lib/apt/lists/*
