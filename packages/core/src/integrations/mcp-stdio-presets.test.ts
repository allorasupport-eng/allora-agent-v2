import { describe, expect, it } from "vitest";
import { MCP_STDIO_PRESETS } from "./mcp-stdio-presets.js";

describe("MCP_STDIO_PRESETS", () => {
  it("pins every npx package to an exact version", () => {
    for (const { command, args } of MCP_STDIO_PRESETS) {
      if (command !== "npx") continue;
      const spec = args.find((arg) => !arg.startsWith("-"));
      expect(spec).toMatch(/^(@[^/]+\/)?[^@]+@\d+\.\d+\.\d+$/);
    }
  });

  it("runs every other preset from an absolute path the operator installed", () => {
    for (const { command } of MCP_STDIO_PRESETS) {
      if (command === "npx") continue;
      expect(command).toMatch(/^\/opt\/mcp\/bin\/[a-z0-9-]+$/);
    }
  });
});
