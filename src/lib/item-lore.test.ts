import { describe, expect, it } from "vitest";

import { loreBlocksUse, loreLevel, loreState } from "./item-lore";

const item = { id: "a", name: "Band-aid", category: "consumable", heal_hp: 3, lore_level: "" };

describe("reconhecer itens", () => {
  it("remédio é difícil e comida todos sabem", () => {
    expect(loreLevel(item).key).toBe("dificil");
    expect(
      loreLevel({ id: "b", name: "Ração", category: "consumable", survival_tag: "Ração" }).key,
    ).toBe("livre");
    expect(loreLevel({ ...item, lore_level: "facil" }).dc).toBe(6);
  });
  it("difícil desconhecido não se usa", () => {
    expect(loreBlocksUse({ known_items: {} }, item)).toBe(true);
    expect(loreBlocksUse({ known_items: { a: false } }, item)).toBe(true);
    expect(loreState({ known_items: { a: false } }, item)).toBe("failed");
    expect(loreBlocksUse({ known_items: { a: true } }, item)).toBe(false);
    expect(loreBlocksUse({ known_items: {} }, { ...item, lore_level: "medio" })).toBe(false);
  });
  it("sem as colunas novas nada muda", () => {
    expect(loreState({}, item)).toBe("known");
    const { lore_level: _old, ...before } = item;
    expect(loreState({ known_items: {} }, before)).toBe("known");
  });
});
