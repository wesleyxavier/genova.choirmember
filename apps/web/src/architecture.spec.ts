// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = resolve(import.meta.dirname);

/** Which layers a layer may import. Inner layers never import outer ones. */
const ALLOWED: Record<string, string[]> = {
  domain: ["domain"],
  application: ["domain", "application"],
  infrastructure: ["domain", "application", "infrastructure"],
  presentation: ["domain", "application", "infrastructure", "presentation", "i18n", "di"],
  i18n: ["i18n", "domain"],
  di: ["domain", "application", "infrastructure", "di"],
};

/** Backend of the Next.js app. It stays until the Rust API replaces it, and the SPA must not use it. */
const LEGACY_DIRS = ["server", "app"];

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listSourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

function importsOf(file: string): string[] {
  const source = readFileSync(file, "utf8");
  const found: string[] = [];
  const pattern = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?["']([^"']+)["']/g;
  for (const match of source.matchAll(pattern)) found.push(match[1]);
  return found;
}

function layerOfPath(absolutePath: string): string | null {
  const [first] = relative(SRC, absolutePath).split(sep);
  return first ?? null;
}

function resolveImport(file: string, specifier: string): string | null {
  if (specifier.startsWith("@/")) return resolve(SRC, specifier.slice(2));
  if (specifier.startsWith(".")) return resolve(dirname(file), specifier);
  return null;
}

const files = listSourceFiles(SRC).filter((file) => {
  const layer = layerOfPath(file);
  return layer !== null && layer in ALLOWED;
});

describe("frontend architecture (clean architecture + Vite)", () => {
  it("finds the source files of every layer", () => {
    for (const layer of Object.keys(ALLOWED)) {
      expect(files.some((file) => layerOfPath(file) === layer), layer).toBe(true);
    }
  });

  it("never lets an inner layer import an outer layer", () => {
    const violations: string[] = [];
    for (const file of files) {
      const layer = layerOfPath(file)!;
      for (const specifier of importsOf(file)) {
        const target = resolveImport(file, specifier);
        if (!target) continue;
        const targetLayer = layerOfPath(target);
        if (targetLayer && targetLayer in ALLOWED && !ALLOWED[layer].includes(targetLayer)) {
          violations.push(`${relative(SRC, file)} (${layer}) imports ${specifier} (${targetLayer})`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it("imports nothing from next, @serwist/next or the legacy server", () => {
    const violations: string[] = [];
    const all = listSourceFiles(SRC).filter((file) => {
      const [first] = relative(SRC, file).split(sep);
      return !LEGACY_DIRS.includes(first) && first !== "middleware.ts";
    });
    for (const file of all) {
      for (const specifier of importsOf(file)) {
        const isNext = specifier === "next" || specifier.startsWith("next/") || specifier.startsWith("@serwist/next");
        const isLegacy = LEGACY_DIRS.some((dir) => specifier.startsWith(`@/${dir}/`));
        if (isNext || isLegacy) violations.push(`${relative(SRC, file)} imports ${specifier}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("keeps file names in English (no pt-BR route names in components)", () => {
    const portuguese = /(apresentacoes|biblioteca|configuracoes|lixeira|gerenciar|importar|recados|repertorio|entrar|bem-vindo)/i;
    const offenders = files
      .map((file) => relative(SRC, file))
      .filter((path) => portuguese.test(path.split(sep).pop() ?? ""));
    expect(offenders).toEqual([]);
  });
});
