import { describe, expect, it } from "vitest";
import { extractUniqueFolders } from "./use-storage-folders";

describe("extractUniqueFolders", () => {
  it("filters only folder entries and returns unique normalized folder paths", () => {
    const folders = extractUniqueFolders([
      { name: "Culto de Domingo", path: "/Culto de Domingo", isFolder: true },
      { name: "Cantata de Páscoa", path: "/Cantata de Páscoa", isFolder: true },
      { name: "Culto de Domingo", path: "/Culto de Domingo", isFolder: true },
      { name: "partitura.pdf", path: "/Culto de Domingo/partitura.pdf", isFolder: false },
      { name: "   ", path: "   ", isFolder: true },
    ]);

    expect(folders).toEqual(["Culto de Domingo", "Cantata de Páscoa"]);
  });

  it("falls back to entry name when path is empty", () => {
    const folders = extractUniqueFolders([
      { name: "Natal 2026", path: "", isFolder: true },
    ]);

    expect(folders).toEqual(["Natal 2026"]);
  });

  it("extracts direct children when currentPath is provided", () => {
    const folders = extractUniqueFolders(
      [
        { name: "Cantata", path: "/Cantata", isFolder: true },
        { name: "2026", path: "/Cantata/2026", isFolder: true },
        { name: "Ensaio", path: "/Cantata/2026/Ensaio", isFolder: true },
        { name: "Natal", path: "/Cantata/Natal", isFolder: true },
      ],
      "Cantata"
    );

    expect(folders).toEqual(["Cantata/2026", "Cantata/Natal"]);
  });
});
