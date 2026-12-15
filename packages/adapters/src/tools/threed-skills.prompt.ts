/**
 * Built-in skills for 3D modelling, 3D scene creation and 3D filming on the bot's computer.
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
];
