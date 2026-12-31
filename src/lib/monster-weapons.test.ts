import { describe, expect, it } from "vitest";

import type { CatalogItemRow } from "./give-item";
import { monsterWeaponOptions } from "./monster-weapons";

const catalog = [
  { id: "w", name: "Facão", category: "weapon", damage: "1d6+2", range: 1, traits: [] },
  { id: "c", name: "Ração", category: "consumable", damage: null, range: 0, traits: [] },
] as unknown as CatalogItemRow[];

describe("armas de monstro", () => {
  it("só as armas viram ataque, com o dano delas e o acerto do monstro", () => {
    const options = monsterWeaponOptions(
      [
        { uid: "1", catalog_item_id: "w", name: "Facão" },
        { uid: "2", catalog_item_id: "c", name: "Ração" },
        { uid: "3", catalog_item_id: "apagado", name: "Velha" },
      ],
      catalog,
      4,
    );
    expect(options.map((o) => o.id)).toEqual(["loot-1"]);
    expect(options[0]).toMatchObject({ name: "Facão", hitBonus: 4, damage: { bonus: 2 } });
  });
});
