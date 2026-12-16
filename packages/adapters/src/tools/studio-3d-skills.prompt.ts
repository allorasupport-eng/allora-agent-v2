/**
 * 3D studio recipes: precise objects, Blender scenes, and generated worlds.
 * Each tool runs as its own process on the computer or as an MCP server; none is bundled here.
 * Setup for operators lives in docs/3d-studio.md.
 */
export const STUDIO_3D_SKILLS: Array<{ name: string; description: string; body: string }> = [
  {
    name: "3D Objects",
    description: "Model a precise 3D part or product and export GLB, STL, STEP or 3MF",
    body: `Build exact, watertight objects (parts, enclosures, furniture, props with real dimensions) with Sculta, a headless modeling engine with its own pipe language. Work in the user's project folder and keep every source script.

1. Pin down the brief: what the object is, its overall size and unit, the features that matter (holes, fillets, wall thickness, threads), and the output: GLB for web and game engines, STL or 3MF for printing, STEP for CAD. Ask only for what you cannot infer.
2. Use the Sculta MCP tools (eval, inspect, tx, export) when they are connected. Otherwise run the CLI on the computer: \`npx -y sculta-3d@0.4.7 <command>\`, or plain \`sculta\` when the image has it installed. Read the language once with \`sculta spec\` (and \`sculta spec --topic <topic>\` for curves, deform, uv, remesh or scene) before writing code.
3. Write the model to \`<name>.sculta\`, set the unit with \`--unit mm\` (or \`units("mm")\`), name each part, and prefer semantic selectors (top, sides, top_rim) over raw indices.
4. Evaluate strictly with a preview: \`sculta eval --strict --critique --scene --out <name>.glb --render <name>.png <name>.sculta\`. Add \`--draw <name>.svg\` for a dimensioned blueprint and repeat \`--out\` for more formats (\`.stl\`, \`.3mf\`, \`.step\`).
5. Check the result: the report must say WT=ok and NM=0, sizes must match the brief, and \`--critique\` or \`sculta lint --json\` must be clean. Exit code 3 means a boolean was only approximate: fix the operation instead of switching to --no-strict.
6. Look at the PNG preview before reporting. Attach the preview and the exported files, and list the final dimensions and file paths.

Sculta is GPL-3.0 software. Run it as a separate program; never paste its source into the user's code.`,
  },
  {
    name: "3D Scenes",
    description: "Build and render a Blender scene with real materials, lights and props",
    body: `Compose scenes, props, simple characters and animation in Blender, then render stills or turntables. Save the .blend, a GLB export, and the renders in the project folder.

1. Agree on the shot: subject, mood, camera framing, resolution, still or animation, and the outputs (PNG or MP4 render, .blend, GLB). Ask only for what changes the result.
2. Pick the driver:
   - MifBlender first for full scenes: its tools start with bl_ (plus find_tools and mif_call) and drive a headless Blender with typed, checked calls for modeling, materials, lighting, cameras, animation, rendering (bl_render_still, bl_render_animation) and export (bl_export_scene for FBX, glTF/GLB or USD). Call bl_status first. With the lean tool set, use find_tools to find the operation and mif_call to run it. Prefer typed tools; run_python is usually switched off, so do not plan around it. Each call is one undo step and answers with what it read back from the scene: check that answer before moving on. Its files are written where its Blender runs, which may not be your computer; renders also come back as images. If you cannot reach the saved files from the project folder, say so and rerun the final save and export with headless Blender on the computer.
   - Other Blender MCP tools (names like get_scene_info, execute_blender_code) when those are connected instead.
   - Otherwise headless Blender on the computer: write \`scene.py\` with bpy and run \`blender -b -P scene.py\` (or \`blender -b scene.blend -P edit.py\`). Check \`blender --version\` first; if Blender is missing, tell the user the computer image needs the 3D studio tools and continue with what works.
   - Precise solid parts (enclosures, brackets, threaded or dimensioned pieces) come from the 3D Objects skill with Sculta: export them as GLB and import them into the scene rather than modeling them in Blender.
3. Build in passes: blockout with primitives or imported models (\`bpy.ops.import_scene.gltf\` for GLB from the 3D Objects or 3D Worlds skills), then materials, then lighting, then camera. Use real-world scale in metres and name every object and collection.
4. Look and light with Poly Haven (free CC0 assets): list with \`curl -s -A "ALLORA-3D-Studio" "https://api.polyhaven.com/assets?t=hdris"\` (or t=textures, t=models, with \`&c=<category>\`), get download URLs from \`https://api.polyhaven.com/files/<id>\`, and download 1k or 2k files. Use an HDRI for world lighting and PBR textures (diffuse, normal GL, roughness, displacement) for surfaces. Credit Poly Haven when you list sources.
5. Render: Cycles on CPU with a capped sample count (64 to 128) and denoising for stills, or EEVEE for quick previews and animation. Write to explicit paths with \`bpy.context.scene.render.filepath\` and \`bpy.ops.render.render(write_still=True)\`, or \`animation=True\` for frames, then ffmpeg for MP4.
6. Save with bl_save_file or \`bpy.ops.wm.save_as_mainfile(filepath=...)\`, and export with bl_export_scene or \`bpy.ops.export_scene.gltf(filepath=..., export_format="GLB")\` (FBX for game engines, USD for film pipelines when asked). Look at the render before reporting, fix obvious problems (black frames, missing textures, clipped camera), then attach the render and list every file.`,
  },
  {
    name: "3D Worlds",
    description: "Turn photos, video or a theme into a 3D world with props and rigs",
    body: `Assemble an explorable 3D world from the user's photos or video, generated props, rigged characters and a Poly Haven look. Each generator is heavy: decide where it runs before starting, and tell the user what each step costs in time.

1. Clarify the goal: from real captures (photos or video of a place) or from a theme, the size of the area, which hero props or characters it needs, and the final format (GLB scene, .blend, renders or a turntable video). Check the licenses below against the user's use.
2. Scene from captures with Meta Grog3D: it turns one or more unposed photos, or video frames, into a complete scene mesh, optionally textured. Extract 4 to 12 sharp frames from video with \`ffmpeg -i in.mp4 -vf fps=1 frames/%03d.png\`. Locally it needs Linux, an NVIDIA GPU with 48 GB or more, and its repository (github.com/facebookresearch/grog3d): \`grog3d frames/*.png --out out/ --texture\` writes out/single_repaired.ply and out/single_textured.glb. Without that GPU, use the hosted demo (huggingface.co/spaces/facebook/grog3d) through gradio_client as in step 3. Output is in the first view's camera frame and not in metres: rescale and orient it in Blender. The weights are for non-commercial research only.
3. Props from images with Tencent Hunyuan3D 2.1 (shape plus PBR texture). On a GPU computer follow the repository's install (github.com/Tencent-Hunyuan/Hunyuan3D-2.1) and use its Python pipeline. Otherwise call the hosted Space: \`uv run --with gradio_client python\`, then \`Client("tencent/Hunyuan3D-2.1")\`, print \`client.view_api()\` to learn the endpoint names and inputs, and save the returned GLB. Generate one clean, front-facing image per prop on a plain background first if the user has none. Its license excludes use in the EU, the UK and South Korea.
4. Rig characters with UniRig (github.com/VAST-AI-Research/UniRig, NVIDIA GPU with 8 GB or more): \`bash launch/inference/generate_skeleton.sh --input char.glb --output char_skeleton.fbx\`, then \`generate_skin.sh --input char_skeleton.fbx --output char_skin.fbx\`, then \`merge.sh --source char_skin.fbx --target char.glb --output char_rigged.glb\`. Check the skeleton before skinning; missing limbs or tails ruin the skin.
5. Precise man-made pieces (signs, railings, machinery) come from the 3D Objects skill.
6. Assemble and finish with the 3D Scenes skill: import every GLB into one Blender scene, fix scale and ground contact, decimate heavy meshes, add a Poly Haven HDRI and ground textures, place cameras, and add simple animation to rigged characters if asked.
7. Export the world as GLB (and .blend), render a few establishing shots, look at them, then attach the renders and list every file with what produced it. If a step could not run (no GPU, Space busy or out of quota), say which and what the user can do, and still deliver the parts that worked.`,
  },
];
