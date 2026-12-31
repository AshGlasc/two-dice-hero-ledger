import { describe, expect, it } from "vitest";

import { itemShape, itemTint } from "./item-art";

describe("desenho do item", () => {
  it("o nome decide antes da descrição", () => {
    expect(itemShape({ name: "Antifúngico", description: "Cala o zumbido." })).toBe("vial");
    expect(
      itemShape({ name: "Faca de combate", description: "Guardada numa caixa de papel." }),
    ).toBe("knife");
    expect(itemShape({ name: "braçadeira enferrujada" })).toBe("armor");
    expect(itemShape({ name: "Barra de ferro / Pé de cabra", category: "weapon" })).toBe("bar");
  });
  it("sem pista no nome usa a descrição, e sem nada usa a caixa", () => {
    expect(itemShape({ name: "Lembrança", notes: "Uma foto rasgada." })).toBe("paper");
    expect(itemShape({ name: "Coisa estranha" })).toBe("box");
    expect(itemShape({ name: "Coisa estranha", category: "weapon" })).toBe("knife");
  });
  it("a cor segue o material", () => {
    expect(itemTint({ name: "Braçadeira enferrujada" })).toBe("#b07048");
    expect(itemTint({ name: "Ampola", description: "Vidro âmbar." })).toBe("#d99a3d");
  });
});
