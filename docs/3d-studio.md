# 3D studio

Bots can build 3D in three sizes:

- **Objects**: precise parts and products with exact dimensions, exported as GLB, STL, STEP or 3MF.
- **Scenes**: Blender scenes with real materials, HDRI lighting, props, simple characters and
  animation, saved as `.blend`, GLB and renders.
- **Worlds**: a whole place built from photos or video, filled with generated props and rigged
  characters, then finished in Blender.

Three built-in skills cover them: **3D Objects**, **3D Scenes** and **3D Worlds**. A bot picks the
right one on its own, or type **/** and choose it. The skills run tools on the bot's computer and use
MCP servers when an admin has connected them. Everything below is optional: without it the skills
still work wherever the tools they need are reachable, and tell the user what is missing.

## The tools

| Tool | What it does | How ALLORA runs it | License |
| --- | --- | --- | --- |
| [Sculta](https://github.com/wrong-nebula/sculta) (npm [`sculta-3d`](https://www.npmjs.com/package/sculta-3d)) | Headless modeling engine for agents: watertight booleans, bevels, threads, previews, GLB/STL/STEP/3MF export | CLI on the computer, or stdio MCP server (4 tools: `eval`, `inspect`, `tx`, `export`) | GPL-3.0, run as a separate program only |
| [Blender](https://www.blender.org/) | Modeling, materials, lighting, animation, rendering | `blender -b -P script.py` on the computer | GPL |
| [MCP for Blender](https://github.com/ahujasid/blender-mcp) (PyPI `mcp-for-blender`, formerly `blender-mcp`) | Drives a running Blender: scene info, Python execution, viewport screenshots, Poly Haven and Sketchfab assets | stdio MCP server next to a Blender that has its add-on enabled | GPL-3.0 |
| [MifBlender](https://github.com/mifsopo1/MifBlender) (PyPI `mifblender-mcp`) | About 740 typed, checked Blender tools for modeling, sculpting, rigging, animation and rendering, each one undo step | stdio MCP server that starts a private headless Blender per user connection | Add-on MIT; server free incl. commercial use, source-available (no selling or modified copies) |
| [Meta Grog3D](https://github.com/facebookresearch/grog3d) ([weights](https://huggingface.co/facebook/grog3d), [demo](https://huggingface.co/spaces/facebook/grog3d)) | One or more unposed photos, or video frames, to a complete scene mesh, optionally textured | Locally on a GPU computer (Linux, NVIDIA, 48 GB or more), or the hosted demo through `gradio_client` | Weights: FAIR non-commercial research |
| [Tencent Hunyuan3D 2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1) ([Space](https://huggingface.co/spaces/tencent/Hunyuan3D-2.1)) | Image to 3D model with PBR textures | Locally on a GPU computer, or the hosted Space through `gradio_client` | Tencent Hunyuan community license (excludes the EU, UK and South Korea) |
| [UniRig](https://github.com/VAST-AI-Research/UniRig) ([model](https://huggingface.co/VAST-AI/UniRig)) | Automatic skeleton and skinning weights for a mesh | Locally on a GPU computer (NVIDIA, 8 GB or more) | MIT |
| [Poly Haven](https://polyhaven.com/) ([API](https://api.polyhaven.com), [terms](https://github.com/Poly-Haven/Public-API/blob/master/ToS.md)) | Free CC0 HDRIs, textures and models | HTTPS from the computer, or an OpenAPI connector | Assets CC0; the live API asks for a named user agent and a visible credit |

None of these is bundled with ALLORA or linked into its code. Sculta and MCP for Blender are
GPL-3.0: keep them as separate processes or installed binaries, never copy their source into this
repository.

## Give computers the 3D tools

The published computer image leaves the 3D tools out, because Blender adds about 1 GB. Build an
image with them for Docker computers:

```bash
docker build --build-arg INSTALL_3D=1 -t rakazo-computer-3d infra/sandboxes/computer
```

```env
RAKAZO_COMPUTER_IMAGE=rakazo-computer-3d
RAKAZO_COMPUTER_IMAGE_TAG=latest
```

Start the stack with `bash install-images.sh --pull-never` after pulling the other images once, as
for any [locally built computer image](./self-host-sandbox-providers.md#bot-browser). New computers
use the image; an existing computer picks it up when it is replaced.

`INSTALL_3D=1` adds:

- `blender`: the official Blender 4.5 LTS build on amd64, checked by sha256 (`BLENDER_VERSION` and
  `BLENDER_SHA256_AMD64` build arguments), or Debian's older `blender` package on arm64.
- `sculta` and `sculta-mcp` from npm `sculta-3d` (`SCULTA_VERSION`, default 0.4.7).
- `python3d`: a Python with `trimesh`, `numpy`, `pillow`, `pygltflib` and `gradio_client`, for mesh
  checks and calling hosted Spaces.
- `/opt/mcp/bin/mifblender-mcp` and `/opt/mcp/bin/mifblender-headless` from PyPI `mifblender-mcp`
  (`MIFBLENDER_VERSION`, default 1.5.4); see [MifBlender](#mifblender).

Without the image, the **3D Objects** skill still works on any computer through
`npx -y sculta-3d@0.4.7`, because the image already has Node.js, and the hosted Spaces work through
`uv run --with gradio_client python`.

Grog3D, Hunyuan3D and UniRig need an NVIDIA GPU to run locally. Give Docker computers GPUs with
`SANDBOX_COMPUTER_COMPUTE_GPUS` (see [GPUs for programs](./self-host-docker-computers.md#gpus-for-programs));
the bot then installs each model in its home following the model's README. Grog3D needs at least
48 GB of GPU memory, Hunyuan3D 2.1 around 10 GB for shape alone and more with textures, UniRig 8 GB.

## Connect MCP servers

Stdio MCP servers run inside the API and worker, so only an admin can add them, and only when the
deployment allows the command. Set these on the API and worker, then recreate both:

```env
MCP_STDIO_ENABLED=true
MCP_STDIO_ALLOWED_COMMANDS=npx,/opt/mcp/bin/mcp-for-blender,/opt/mcp/bin/mifblender-mcp
```

List only the commands you use. Then open **Settings**, add each server and choose which bots can use
it. [`examples/3d-studio/mcp-servers.json`](../examples/3d-studio/mcp-servers.json) holds the same
entries in the common `mcpServers` format.

### Sculta

| Field | Value |
| --- | --- |
| Command | `npx` |
| Arguments | `-y -p sculta-3d@0.4.7 sculta-mcp --root /data/3d-studio` |

ALLORA installs the pinned package once into `MCP_PACKAGES_DIR` and runs its bin directly. Sculta's
npm build is WebAssembly with no install scripts, so nothing else is needed. `--root` (or the
`SCULTA_MCP_ROOT` variable) is the only folder its `export` tool may write to, on the API and worker
host, not on the bot's computer. Leave it out to allow no file access at all: `eval` still returns
the model report and an inline preview. For files the user should get, the skill runs the CLI on the
bot's computer instead.

### MCP for Blender

`uvx` is refused as a launcher, so install the server on the host and allowlist the binary:

```bash
python3 -m venv /opt/mcp && /opt/mcp/bin/pip install mcp-for-blender
```

| Field | Value |
| --- | --- |
| Command | `/opt/mcp/bin/mcp-for-blender` |
| Environment | `BLENDER_HOST=localhost`, `BLENDER_PORT=9876`, `BLENDER_MCP_SAFE_MODE=1` |

The server talks to a running Blender with the MCP for Blender add-on (`addon.py` from the
repository) enabled and its server started. That Blender must be reachable from the API and worker:
the same machine (for example a workstation running ALLORA itself), or another machine through an
SSH tunnel. The add-on's socket has no authentication, so never expose its port to a network.
`BLENDER_MCP_SAFE_MODE=1` checks each script before Blender runs it.

### MifBlender

[MifBlender](https://github.com/mifsopo1/MifBlender) (PyPI `mifblender-mcp`, pinned to 1.5.4) gives
bots about 740 typed Blender tools for full scenes: materials, lighting, cameras, animation,
rendering and FBX, glTF and USD export. The **3D Scenes** skill uses it first and leaves precise solid
parts to Sculta. It needs Blender 3.6 or newer, so it works with the amd64 image's Blender 4.5 but
not with Debian's older arm64 package.

Install it with [`install-mifblender.sh`](../infra/sandboxes/computer/install-mifblender.sh), which
`INSTALL_3D=1` runs for computers. Stdio MCP servers run on the API and worker, so run the same
script there too, as root, after installing Blender (`BLENDER_BIN` points at it if `blender` is not
on the path):

```bash
sudo MIFBLENDER_VERSION=1.5.4 bash infra/sandboxes/computer/install-mifblender.sh
```

It puts the unmodified package in its own venv (`/opt/mcp/mifblender-venv`) and adds two scripts:

- `/opt/mcp/bin/mifblender-mcp`: the stdio server. ALLORA starts one per user connection, and each
  one starts its **own** headless Blender on a free port with a fresh token file and a private
  working directory (under `$TMPDIR`), so users never share or see each other's scene. That Blender
  is stopped and its directory removed when the server exits (`MIFBLENDER_KEEP_SESSION=1` keeps the
  directory). Each Blender uses a few hundred MB of RAM, so size the host for your concurrent 3D
  users. `MIFBLENDER_SHARED=1` brings back one shared Blender on `MIF_BLENDER_PORT` (8792), for a
  single-user setup. It defaults `MIF_TOOL_PACKS=lean` and `MIF_HINTS=off`.
- `/opt/mcp/bin/mifblender-headless`: `blender --background` that loads the MifBridge add-on straight
  from the installed package and serves it with `MifBlender.serve_forever()`, the add-on's documented
  headless entry point. Run it yourself to keep one Blender up.

| Field | Value |
| --- | --- |
| Command | `/opt/mcp/bin/mifblender-mcp` |
| Environment | none needed; optionally `MIF_TOOL_PACKS=lean`, `MIFBLENDER_SHARED=1` |

The add-on listens on `127.0.0.1` only and uses its own port, so it can run beside MCP for Blender.
The server and the headless Blender share the per-user token file `~/.mifbridge/blender_token` (or
`MIF_BLENDER_TOKEN` when set for both), so run them as the same user. The add-on's `run_python` tool
is on by default upstream; `mifblender-headless` switches it off unless `MIFBLENDER_ALLOW_RUN_PYTHON=1`,
which keeps bots on the typed tools. `MIF_TOOL_PACKS=lean` starts with a few discovery tools
(`find_tools`, `mif_call`) and loads the rest on demand, which keeps the tool list inside
`MCP_MAX_TOOLS`; `blender` loads all of them and needs `MCP_MAX_TOOLS=1000`. Files it saves and
exports land on the machine running its Blender.

**Licence:** free for any use, including commercial work. The Blender add-on is MIT. The server is
source-available, not open source: its licence lets you share it unchanged but forbids selling it or
publishing modified copies, so ALLORA installs the unmodified package from PyPI and never vendors or
patches it.

### Poly Haven

The skills call `https://api.polyhaven.com` directly with the user agent `ALLORA-3D-Studio`, as the
API's terms ask, and credit Poly Haven when they list sources. To give bots typed tools instead, add
it in **Integrations** with **+**, **OpenAPI**, the description
`https://api.polyhaven.com/api-docs/swagger.json` and **No auth**. MCP for Blender also has Poly
Haven built in.

## Outputs

The skills save their work in the bot's project folder on its computer:

- Objects: the `.sculta` source, `.glb` (plus `.stl`, `.3mf` or `.step` when asked), a PNG preview
  and an optional SVG blueprint.
- Scenes: `scene.py`, the `.blend`, a `.glb` export and PNG or MP4 renders.
- Worlds: the generated and rigged GLBs, the assembled `.blend` and `.glb`, and establishing shots.

Bots attach previews and renders to the chat and list every file they made.
