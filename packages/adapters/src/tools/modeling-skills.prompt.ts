/**
 * Built-in skill for modeling 3D objects and scenes on the bot's computer.
 * The engine runs from a pinned npm package, so it needs no install step and no GPU.
 */
export const MODELING_ENGINE_PACKAGE = "sculta-3d@0.4.7";

export const MODELING_SKILLS: Array<{ name: string; description: string; body: string }> = [
  {
    name: "3D Modeling",
    description: "Build 3D objects and scenes, then export GLB, STL, STEP or a PNG preview",
    body: `Model real, watertight 3D objects and multi-part scenes with Sculta, a small headless modeling engine that runs on your computer. Use it for props, products, mechanical parts, enclosures, gears, furniture, rooms and small scenes. It needs no GPU and no install: run it with npx.

## 1. Learn the language once
- Run \`npx -y ${MODELING_ENGINE_PACKAGE} spec\` and read the short reference. For bends, twists, curves, sweeps, UVs or scene grouping, also run \`spec --topic deform|curves|uv|remesh|scene\`.
- Scripts are pipes: \`name = expr | op | op\`. Z is up, units default to metres; start with \`units("mm")\` for printable parts. Prefix helper meshes with \`_\` so they stay out of the scene.
- Select edges and faces by meaning (\`top_rim\`, \`vertical\`, \`top\`, \`sides\`), never by index.

## 2. Build in one or two passes
- Write the whole object or scene as one parametric script: shared numbers as variables, repeated parts with \`def\` macros, list comprehensions and \`at=[...]\` batches, materials with \`mat("name", color=(r,g,b), metallic=, roughness=)\`.
- Save it to a \`.sculta\` file in the project, then evaluate, render and export in one command:
  \`npx -y ${MODELING_ENGINE_PACKAGE} eval --strict --critique --scene --out model.glb --render preview.png --view quad model.sculta\`
- Always pass \`--scene\` for anything with more than one named part; without it only the last part exports. Never merge separate parts with booleans just to export them together.

## 3. Check before showing
- Read the eval output: every part must report \`WT=ok\` and \`NM=0\`, and \`size\` and \`bbox\` must match the dimensions you intended. Fix lint warnings about intersecting or floating parts.
- Open the PNG preview and look at it. Fix anything that looks wrong, then re-run.

## 4. Deliver
- Give the user the preview image and the files they need: \`.glb\` for web, games and AR; \`.stl\` or \`.3mf\` for 3D printing; \`.step\` for CAD; \`.obj\` for other tools; \`--draw blueprint.svg\` for a dimensioned drawing.
- Keep the \`.sculta\` script with the files so the model can be changed later by editing its numbers.
- To show a model on a website, export \`.glb\` and load it with the 3D and WebGL skill.

When the bot has the Sculta MCP server connected, its eval, inspect, tx and export tools do the same work turn by turn and keep the scene between calls; prefer them for long iterative edits.`,
  },
];
