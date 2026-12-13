import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  templatePackages,
  WEB_PROJECT_TEMPLATES,
  webProjectTemplate,
} from "@rakazo/core/web-projects";
import { expect, it } from "vitest";
import { siteCheckEngines } from "./site-check-engines.js";

const WARMUP = resolve(import.meta.dirname, "../../../../infra/sandboxes/computer/web-warmup");

function warmup(dir: string): Record<string, string> {
  const pkg = JSON.parse(readFileSync(`${WARMUP}/${dir}/package.json`, "utf8")) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  return { ...pkg.dependencies, ...pkg.devDependencies };
}

it("bakes every template package into the computer image's npm cache", () => {
  const baked = warmup("app");
  for (const template of WEB_PROJECT_TEMPLATES) {
    const pkg = JSON.parse(webProjectTemplate("demo", "Demo", template)["package.json"]!) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    const wanted = { ...pkg.dependencies, ...pkg.devDependencies, ...templatePackages(template) };
    for (const [name, version] of Object.entries(wanted)) {
      expect(baked[name], `${template}: ${name}`).toBe(version);
    }
  }
});

it("bakes every verification engine package into the computer image's npm cache", () => {
  const baked = warmup("site-check");
  for (const engine of siteCheckEngines) {
    for (const [name, version] of Object.entries(engine.packages)) {
      expect(baked[name], `${engine.id}: ${name}`).toBe(version);
    }
  }
});
