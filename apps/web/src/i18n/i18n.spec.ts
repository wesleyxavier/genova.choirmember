import { describe, expect, it } from "vitest";
import { enUS } from "./locales/en-US";
import { esES } from "./locales/es-ES";
import { ptBR } from "./locales/pt-BR";

function collectKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return collectKeys(value as Record<string, unknown>, path);
    }
    return [path];
  });
}

describe("i18n dictionaries", () => {
  it("keeps identical keys across pt-BR, en-US and es-ES", () => {
    const ptKeys = collectKeys(ptBR as unknown as Record<string, unknown>).sort();
    const enKeys = collectKeys(enUS as unknown as Record<string, unknown>).sort();
    const esKeys = collectKeys(esES as unknown as Record<string, unknown>).sort();

    expect(enKeys).toEqual(ptKeys);
    expect(esKeys).toEqual(ptKeys);
  });
});
