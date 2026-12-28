import { expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { hasLoot, lootOf, sheetLoot } from "@/lib/loot";
import { removeChestEntry } from "@/lib/passives";

const key = { uid: "a", catalog_item_id: "i1", name: "Chave" };

it("a ficha soma dinheiro e itens", () => {
  expect(sheetLoot({ money: 500, loot: [key] })).toEqual([
    { uid: "dinheiro", catalog_item_id: "", name: "Dinheiro", money: 500 },
    key,
  ]);
  expect(sheetLoot({ money: 0, loot: [] })).toEqual([]);
  expect(sheetLoot(undefined)).toEqual([]);
});

it("NPC em cena usa a lista própria quando tem uma, mesmo vazia", () => {
  expect(lootOf({ loot: null }, { money: 0, loot: [key] })).toEqual([key]);
  expect(lootOf({ loot: [] }, { money: 9, loot: [key] })).toEqual([]);
});

it("antes da migração não há pertences", () => {
  expect(hasLoot({ id: "x" })).toBe(false);
  expect(hasLoot({ loot: null })).toBe(true);
});

it("tirar um monte de dinheiro não leva o outro com o mesmo uid", () => {
  const pile = (money: number) => ({
    uid: "dinheiro",
    catalog_item_id: "",
    name: "Dinheiro",
    money,
  });
  expect(removeChestEntry([pile(500), pile(300)], "dinheiro")).toEqual([pile(300)]);
});
