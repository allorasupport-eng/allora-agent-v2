/**
 * Built-in skills for 3D modelling, scene creation, world building, filming and 3D video on the bot's computer.
 * Generic how-tos only. Adapted from MIT-licensed open skills; each body names its source repo,
 * which the bot may clone for starters, example models and scripts.
 */
export const THREED_SKILLS: Array<{ name: string; description: string; body: string }> = [
  {
    name: "3D Modelling and Animation",
    description: "Model and animate 3D characters, products and logos (Three.js, Blender)",
    body: `Work like a senior 3D generalist and animator. Professional 3D comes from process, so follow every phase.

Starters, 14 art-style recipes and five rigged example models (human, cat, jet, robot, car) live in https://github.com/matinsizen/ai-3d-animator-skill (MIT). Clone it with \`git clone --depth 1\` and start from the closest example instead of building from scratch.

## Rules
1. Run the intake first: subject, duration, resolution and fps, art style, sound, output format. If the user says "you decide", use 8 s, 1920x1080 at 30 fps, one style, an MP4. Echo a one-line spec (duration in frames) before building.
2. No linear motion except turntables, belts and scrolling. Every key gets a chosen easing.
3. Every entrance has anticipation, every landing has squash, every action ends with a small overshoot and settle.
4. Ground everything with a contact shadow, or make floating obvious with a slow bob.
5. One art style per project: Puffy, Claymation, Low-poly, Voxel, Isometric, Neon, Cel/Anime, Frosted Glass, Realistic PBR, Cartoon Bold, Retro PS1, Steampunk, Dark Fantasy or Minimal Flat. Apply its palette, materials and lighting everywhere. Never ship default gray materials.
6. The camera moves for a reason, with a duration and an easing. Static shots need composition.
7. Preview the first, middle and last frame before a full render.
8. Sound syncs within 2 frames: whoosh before an impact, thud on it, mix peaks below -3 dBFS.

## Pick the path
- Three.js: interactive web scenes, stylized loops, fast video via headless frame capture.
- Blender (\`blender -b -P script.py\`): photorealism, physics (cloth, rigid body), particles, volumetrics, long offline renders. Render one lookdev frame first.

## Workflow
Intake, then art direction, then a timing sheet (each action with start frame, end frame, easing and sound cue), then build, then animate (blocking, splines, polish), then sound, then QA, then deliver the exact file plus a one-paragraph note. Assemble frames and audio with ffmpeg.`,
  },
  {
    name: "3D Scene Builder",
    description: "Build realistic real-time 3D scenes of places and objects in three.js",
    body: `A convincing 3D scene is mostly light and proportion, not polygon count. Build it from real dimensions, in code, with lighting done properly.

A working starter (renderer, sky and sun presets, quality tiers, camera flights, recording hooks) lives in https://github.com/Moh4696/open-3d-skills under skills/threejs-scene/assets/starter. Clone it with \`git clone --depth 1\`, copy the starter and replace scene.js with the subject. Serve over http, not file://.

## Workflow
1. Collect references and real measurements first (storey heights, column spacing, wheelbase) and write them as constants in metres.
2. Block it out in boxes at the right size and check from the views a visitor will see. Fix proportions before detail.
3. Detail by kind: write one window or column as a function and place hundreds with InstancedMesh. Sweep profiles along paths for mouldings, kerbs and rails; lathe round things. Draw textures on canvas with a seeded RNG.
4. Light it: ACES filmic tone mapping, image-based light from the sky, one shadow-casting sun with a fitted, texel-snapped frustum. A low sun (5 to 10 degrees) looks expensive. At night let emissive windows and lamps with bloom carry the scene.
5. Add life (wind, water, traffic) from shared time uniforms so recording stays in sync. A shader patch that moves vertices must also patch the shadow pass.
6. Post stack: RenderPass, GTAO, UnrealBloom, OutputPass, with antialiasing in the composer.

## Performance and camera
- Budget: under 10 ms a frame, under 300 draw calls, under 2 million triangles. Instance repeats, cap pixel ratio at 2, add quality tiers, skip rendering when nothing moves.
- Named vantages for every view; flights between them rise over the midpoint and ease in and out. Respect prefers-reduced-motion.

## Done when
Every vantage looks right at every light preset on a laptop and a phone, with no shadow acne, shimmer, z-fighting, or floating objects. Label real places and brands as unofficial studies and use no logos.`,
  },
  {
    name: "3D Filming",
    description: "Film a cinematic 3D shot in Blender: camera, lighting, sound, render",
    body: `Make a short, realistic cinematic shot in Blender, start to finish. Step scripts for each stage (physics path, camera, night lighting, sound from motion, render checks, clay build-up) live in https://github.com/authrain-cloud-abdullahformuli/claude-blender-skills under skills/blender-film, with car and forest variants beside it. Clone it with \`git clone --depth 1\`, read its SKILL.md and adapt the object names to the scene.

Run Blender headless (\`blender -b -P script.py\`) with absolute output paths. Work on a copy of the .blend before any script that edits materials. Ask before any long render: test at low quality first.

## Workflow
1. Storyboard first: a 10-second shot list with timings, the camera for each shot, where the hero is and what the viewer should feel. Check every later decision against it.
2. Set: lay out the environment from a top-view plan with CC0 assets (Poly Haven), keep the hero's path clear, and pack every asset into the .blend.
3. Motion from physics, not hand-keyed curves: simulate the path, then drive the hero along it with real speed. The camera follows its own path.
4. If a character with limbs looks stiff in the air, swap the hero and keep the set, camera and path. A drone or vehicle tilted by its acceleration rarely looks wrong.
5. Realism pass: AgX view transform, a thin haze, broken texture repeats, wear and dirt where things meet the ground.
6. Night reads as night when practical lights (lamps, windows, car lights) light the scene, not the sky. Use facade roughness as a window mask and light a random subset.
7. Camera like a real operator: recorded handheld shake (Shakify add-on), a close low shot, light bloom and slight lens distortion instead of a colour grade.
8. Sound from the motion: read per-frame distance, speed and side into the mix for pitch, Doppler and pan, using CC0 recordings. Target -14 LUFS.
9. Render: remove hidden duplicate geometry, render six final-quality test stills, then only the frames the edit uses, resumably. Check that every frame exists and none is black or broken before encoding with ffmpeg.
10. Optional reveal: on a fresh copy, turn everything to white clay and drop the pieces in one by one to prove it is real 3D.`,
  },
  {
    name: "3D Video Studio",
    description: "Make a cinematic 3D animated video from a prompt, in code, with sound",
    body: `Turn a product, story or idea into a cinematic 3D animation rendered to MP4 with sound. Every object, light and camera move is written in code: a Three.js scene rendered frame by frame in headless Chrome and encoded with ffmpeg. No GPU, Blender or paid API is needed.

The renderer (scripts/render.mjs), a starter scene, six tested looks and the cinematography guide live in https://github.com/cumalibilgic/cinematic-3d-video (MIT). Clone it with \`git clone --depth 1\`, run \`node scripts/render.mjs --doctor\` and install anything it reports missing (Node 22+, ffmpeg, Chrome).

## Workflow
1. Brief in one or two sentences: subject, mood, length, aspect ratio, on-screen text, sound. If open, use 1920x1080 (1080x1920 for Reels, Shorts and TikTok), 30 fps, 8 to 12 s, one hero object, one camera move, one title, and say what you chose. A first render beats a second question.
2. Read references/cinematography.md and the one look in references/looks.md that fits, then copy templates/starter and replace the hero, palette, camera path and text.
3. Scene rules: everything animated is a pure function of time t (seeded random only, no clocks), the page exposes window.seek(t), window.__duration and window.__ready after assets load. Emissive parts go above 1.0 so bloom picks them up. Text is HTML over the canvas. One key light, one or two rim lights, reflective materials on a dark, slightly reflective floor.
4. Check before rendering: \`--check\`, then \`--stills 0,2,4,6 --sheet --qa\` and look at sheet.png. Fix exposure, composition and text legibility first.
5. Sound: write a timing sheet of every hit and move, then build a soundtrack and SFX cued to it (whoosh before a move, impact on it) and pass it with \`--audio\`. Keep peaks below -1 dBFS.
6. Render once with \`--scale 2\`. Estimate time from two or three frames first; if over about 10 minutes, tell the user and offer a faster option.
7. Verify the MP4 itself with ffprobe and two pulled frames, then deliver the MP4 and the scene folder for tweaks.

For a real object that must look filmed (food, glass, liquid, jewellery), use the Blender path in references/blender.md, or the 3D Filming skill.`,
  },
  {
    name: "3D World Builder",
    description: "Build 3D worlds from photos: scenes, models, rigs, Blender, Poly Haven",
    body: `Build a full 3D world with five free tools, then assemble and render it in Blender on the bot's computer. Pick only the steps the request needs.

1. World from photos or video (Meta Grog3D). Turns 1 to 4 unposed photos, or frames from a video, into a complete scene mesh (GLB). Call the public Space with gradio_client (\`pip install gradio_client\`):
   \`Client("facebook/grog3d").predict(files=[handle_file(p) for p in photos], video=None, frames="4", texture=True, chunks="1", cull=0, floaters=0, gravity=True, seed=0, api_name="/reconstruct")\`. For a video pass \`video={"video": handle_file(path)}\` and files=[]. The second output is the list of downloads. Weights are non-commercial research only: tell the user before using results commercially.
2. Photo to 3D model (Tencent Hunyuan3D 2.1). One photo becomes a textured mesh for characters and props:
   \`Client("tencent/Hunyuan3D-2.1").predict(image=handle_file(photo), steps=30, guidance_scale=5.0, seed=1234, octree_resolution=256, check_box_rembg=True, num_chunks=8000, randomize_seed=True, api_name="/generation_all")\`. Outputs: the white mesh, then the textured mesh. Its license excludes the EU, UK and South Korea, and products over 1 million monthly users need Tencent's license.
3. Auto-rig (UniRig, https://github.com/VAST-AI-Research/UniRig, MIT). Adds a skeleton and skinning weights to an OBJ, FBX, GLB or VRM so it can move. It needs an NVIDIA GPU with 8 GB or more. Without one, rig in Blender with Rigify or a simple armature with automatic weights, and say so.
4. Blender. Install Blender 4.4+ on the computer if missing and drive it headless with Python (\`blender -b -P script.py\`, absolute paths): import the GLBs, place and scale them, add lights and a camera, animate and render. The same tools Blender MCP (https://github.com/ahujasid/blender-mcp) exposes are all reachable through bpy. Render stills to check the scene before any animation.
5. Poly Haven. Free CC0 HDRIs, textures and models with no key: list with \`https://api.polyhaven.com/assets?type=hdris\` (or textures, models), get file links with \`https://api.polyhaven.com/files/<id>\`, download at 1k or 2k, and apply in Blender (HDRI as world lighting, PBR maps on materials).

Hosted Spaces can queue or hit a usage quota. If one fails, retry once, then tell the user and offer the next best step. Deliver renders as images or MP4 (assemble frames with ffmpeg) and the .blend for edits. For a cinematic shot, continue with the 3D Filming skill.`,
  },
];
