import { describe, expect, it } from "vitest";

import { attackOptionsForMonster, sortByInitiative } from "./combat";
import {
  canHaveCompanion,
  cellBeside,
  companionAttack,
  companionOf,
  companionOwner,
  companionStats,
} from "./companion";
import type { Monster } from "./rpg-queries";

const gilba = { id: "g", hp_max: 90, defense: 9, attack_bonus: 5 } as Monster;

describe("companheiros", () => {
  it("só libera no nível 5 e some antes da migração", () => {
    expect(canHaveCompanion({ id: "a", level: 4, companion_id: "g" })).toBe(false);
    expect(canHaveCompanion({ id: "a", level: 5, companion_id: null })).toBe(true);
    expect(canHaveCompanion({ id: "a", level: 9 })).toBe(false);
    expect(companionOf({ id: "a", level: 4, companion_id: "g" }, [gilba])).toBeNull();
    expect(companionOf({ id: "a", level: 5, companion_id: "g" }, [gilba])).toBe(gilba);
  });

  it("não confunde o companheiro com um aliado emprestado", () => {
    const owner = { id: "a", level: 5, companion_id: "g" };
    expect(companionOwner({ monster_id: "g", controller_id: "a" }, [owner])).toBe(owner);
    expect(companionOwner({ monster_id: "z", controller_id: "a" }, [owner])).toBeNull();
    expect(companionOwner({ monster_id: "g", controller_id: null }, [owner])).toBeNull();
  });

  it("limita a força pelo nível do dono", () => {
    expect(companionStats(gilba, 5)).toEqual({ hp: 15, defense: 9, attack: 5 });
    expect(companionStats({ hp_max: 7, defense: 12, attack_bonus: 1 }, 5)).toEqual({
      hp: 7,
      defense: 10,
      attack: 1,
    });
    const [strong] = attackOptionsForMonster("g", '[{"name":"Dente","damageFormula":"2d6+3"}]', 9);
    const weak = companionAttack(strong!, 5);
    expect(weak.hitBonus).toBe(5);
    expect(weak.damage).toEqual({ count: 1, sides: 6, bonus: 2 });
  });

  it("age logo depois do dono, mesmo com outros empatados ou se entrou antes dele", () => {
    const x = (id: string, created_at: string, extra = {}) => ({
      id,
      created_at,
      initiative: 12,
      ...extra,
    });
    const order = sortByInitiative([
      x("gilba", "1", { controller_id: "a" }),
      x("raka", "2", { character_id: "a" }),
      x("capanga", "3"),
    ]);
    expect(order.map((o) => o.id)).toEqual(["raka", "gilba", "capanga"]);
  });

  it("acha a casa livre mais perto", () => {
    expect(cellBeside({ x: 0, y: 0 }, (x, y) => x >= 0 && y >= 0)).toEqual({ x: 1, y: 0 });
    expect(cellBeside({ x: 0, y: 0 }, () => false)).toBeNull();
  });
});
