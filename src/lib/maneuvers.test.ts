import { afterEach, describe, expect, it, vi } from "vitest";

import {
  attackOptionsForCharacter,
  consumeUse,
  pushedCell,
  rollHit,
  type AttackOption,
} from "@/lib/combat";
import { applyManeuver, maneuverCost, maneuversFor } from "@/lib/maneuvers";
import type { GroupData } from "@/lib/rpg-queries";
import { TRAIT_WEAPONS } from "@/lib/starter-catalog";
import { toggleTrait, weaponTraits } from "@/lib/weapon-traits";
import migration from "../../drizzle/migrations/0029_weapon_traits.sql?raw";

/** Ataque montado como na mesa, a partir da arma do catálogo. */
function optionOf(name: string): AttackOption {
  const w = TRAIT_WEAPONS.find((x) => x.name === name)!;
  const group = {
    characters: [{ id: "c", fisico: 4, motor: 4, intelecto: 1, psique: 1, level: 1 }],
    skills: [],
    backpack: [],
    body: [],
    weapons: [
      { ...w, id: "w", character_id: "c", weapon_type: "Arma", notes: "", uses_current: w.uses_max },
    ],
  } as unknown as GroupData;
  return attackOptionsForCharacter(group, "c").find((o) => o.id === "w")!;
}
const names = (weapon: string) => maneuversFor(optionOf(weapon)).map((m) => m.key);

describe("golpes", () => {
  it("cada arma só aceita os golpes que combinam com ela", () => {
    expect(names("Kris")).toEqual(["pesado", "rasteira", "empurrao", "corte"]);
    expect(names("Tombak")).toEqual(["pesado", "rasteira", "empurrao", "giro"]);
    expect(names("Submetralhadora")).toEqual(["mira", "rajada", "aviso"]);
    expect(names("Fuzil de Caça")).toEqual(["mira", "aviso"]);
    expect(names("Zarabatana")).toEqual([]);
    expect(names("Taser da Corporação")).toEqual([]);
  });

  it("aplica bônus, custo e efeito sem mexer no ataque original", () => {
    const kris = optionOf("Kris");
    const heavy = applyManeuver(kris, "pesado");
    expect(heavy.hitBonus).toBe(kris.hitBonus - 2);
    expect(heavy.damage.bonus).toBe(kris.damage.bonus + 3);
    expect(heavy.energyCost).toBe(1);
    expect(kris.energyCost).toBeUndefined();
    expect(applyManeuver(kris, "rajada")).toBe(kris);
    expect(applyManeuver(kris, null)).toBe(kris);
    expect(applyManeuver(optionOf("Submetralhadora"), "rajada")).toMatchObject({
      reach: "area",
      usesCost: 3,
      energyCost: 2,
    });
    expect(applyManeuver(optionOf("Fuzil de Caça"), "aviso")).toMatchObject({
      noDamage: true,
      effectCondition: "fear",
    });
  });

  it("Karambit e Celurit pagam 1 a menos no golpe delas", () => {
    const cost = (weapon: string, key: string) => {
      const o = optionOf(weapon);
      return maneuverCost(maneuversFor(o).find((m) => m.key === key)!, o);
    };
    expect(cost("Karambit", "corte")).toBe(1);
    expect(cost("Kris", "corte")).toBe(2);
    expect(cost("Celurit", "rasteira")).toBe(1);
    expect(cost("Kris", "rasteira")).toBe(2);
  });
});

describe("características", () => {
  it("deduz as armas antigas pelo nome e pelo alcance", () => {
    expect(weaponTraits({ name: "Faca de Combate", range: 1 })).toEqual(["corpo", "lamina"]);
    expect(weaponTraits({ name: "Taco de Madeira", range: 1, traits: [] })).toEqual(["corpo"]);
    expect(weaponTraits({ name: "Revólver .38 Simples", range: 4 })).toEqual(["fogo"]);
    expect(weaponTraits({ name: "Coquetel Molotov", range: 5 })).toEqual(["distancia"]);
    expect(weaponTraits({ name: "Lança", range: 2 })).toEqual(["corpo"]);
    expect(weaponTraits({ name: "Lança-chamas", range: 2 })).toEqual(["distancia"]);
  });

  it("sem tipo marcado, segue o nome e tira o que não combina", () => {
    const traits = ["lamina", "critico"];
    expect(weaponTraits({ name: "Faca", range: 1, traits })).toEqual(["corpo", ...traits]);
    expect(weaponTraits({ name: "Revólver", range: 6, traits })).toEqual(["fogo", "critico"]);
  });

  it("trocar o tipo substitui o anterior", () => {
    expect(toggleTrait(["corpo", "lamina"], "fogo")).toEqual(["fogo"]);
    expect(toggleTrait(["fogo", "automatica", "critico"], "corpo")).toEqual(["corpo", "critico"]);
    expect(toggleTrait(["corpo", "lamina"], "lamina")).toEqual(["corpo"]);
  });

  it("Kris, Fuzil e Taser levam a característica para o ataque", () => {
    expect(optionOf("Kris").critFrom).toBe(11);
    expect(optionOf("Fuzil de Caça").critFrom).toBe(11);
    expect(optionOf("Taser da Corporação").effectCondition).toBe("stunned");
  });

  it("a migração traz as mesmas armas do botão do catálogo", () => {
    for (const w of TRAIT_WEAPONS) {
      const line = migration.split("\n").find((l) => l.startsWith(`SELECT '${w.name}'`)) ?? "";
      expect(line, w.name).toContain(`'${w.damage}', ${w.range},`);
      expect(line, w.name).toContain(`ARRAY[${w.traits.map((t) => `'${t}'`).join(", ")}]`);
    }
  });
});

describe("regras de apoio", () => {
  afterEach(() => vi.restoreAllMocks());

  it("crítico 11+ aceita 6 e 5; o normal só duplo 6", () => {
    const dice = (a: number, b: number) =>
      vi
        .spyOn(Math, "random")
        .mockReturnValueOnce((a - 0.5) / 6)
        .mockReturnValueOnce((b - 0.5) / 6);
    dice(6, 5);
    expect(rollHit(2, 0, 99, 11).outcome).toBe("critical-success");
    dice(6, 5);
    expect(rollHit(2, 0, 99).outcome).toBe("failure");
    dice(5, 5);
    expect(rollHit(2, 0, 99, 11).outcome).toBe("failure");
  });

  it("rajada gasta 3 e não sai com 2", () => {
    expect(consumeUse(7, 15, 3)).toEqual({ ok: true, next: 4 });
    expect(consumeUse(2, 15, 3)).toEqual({ ok: false, next: 2 });
  });

  it("empurrão para na beira do mapa ou em alguém", () => {
    const push = (x: number, occupied: string[] = []) =>
      pushedCell({ x: x - 1, y: 1 }, { x, y: 1 }, 2, 6, 3, {}, new Set(occupied));
    expect(push(2)).toEqual({ x: 4, y: 1, moved: 2 });
    expect(push(4)).toEqual({ x: 5, y: 1, moved: 1 });
    expect(push(5)).toBeNull();
    expect(push(2, ["3,1"])).toBeNull();
    const corner = { "2,1": "wall", "1,2": "wall" } as never;
    const diagonal = (terrain: never) =>
      pushedCell({ x: 0, y: 0 }, { x: 1, y: 1 }, 1, 6, 6, terrain, new Set());
    expect(diagonal(corner)).toBeNull();
    expect(diagonal({} as never)).toEqual({ x: 2, y: 2, moved: 1 });
  });
});
