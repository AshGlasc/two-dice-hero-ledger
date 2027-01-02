import { describe, expect, it } from "vitest";

import {
  addToStash,
  baseCells,
  capacityOf,
  fits,
  isCarried,
  markBase,
  parseBase,
  removeFromStash,
  scrapCount,
  spacesUsed,
  workshopJob,
  worsen,
  type StashEntry,
} from "@/lib/base";

const entry = (name: string, quantity = 1, uid = name): StashEntry => ({
  uid,
  kind: "item",
  name,
  quantity,
  data: { name },
});
const bag = (...names: string[]) => names.map((name) => ({ name }));

describe("espaços da mochila", () => {
  it("itens iguais dividem um espaço e cada arma ocupa um", () => {
    expect(spacesUsed(bag("Ração", "ração ", "Água"), 2)).toBe(4);
  });
  it("cheio só aceita item repetido", () => {
    expect(fits(bag("A", "B"), 0, { name: "a" }, 2)).toBe(true);
    expect(fits(bag("A", "B"), 0, { name: "C" }, 2)).toBe(false);
    expect(fits(bag("A", "B"), 0, { name: "A", weapon: true }, 2)).toBe(false);
    expect(fits(bag("A", "B", "C"), 0, { name: "C" }, 2)).toBe(true);
  });
  it("sem a migração não há limite", () => {
    expect(capacityOf({})).toBeNull();
    expect(capacityOf({ inventory_size: 12 })).toBe(12);
    expect(fits(bag("A"), 50, { name: "B" }, null)).toBe(true);
  });
  it("arma no chão e ataque especial não ocupam", () => {
    expect(isCarried({ hand_slot: "right" })).toBe(true);
    expect(isCarried({ hand_slot: "ground" })).toBe(false);
    expect(isCarried({ weapon_type: "custom_attack" })).toBe(false);
  });
});

describe("despensa", () => {
  it("junta linhas iguais e recusa item novo sem espaço", () => {
    const full = [entry("A")];
    expect(addToStash(full, entry("A", 2, "x"), 1)).toEqual([entry("A", 3)]);
    expect(addToStash(full, entry("B"), 1)).toBeNull();
  });
  it("sucata empilha mesmo com dados diferentes", () => {
    const other = { ...entry("sucata", 2, "y"), data: { notes: "outra" } };
    expect(addToStash([entry("Sucata")], other, 1)).toEqual([entry("Sucata", 3)]);
  });
  it("não retira mais do que existe", () => {
    const stash = [entry("A", 2)];
    expect(removeFromStash(stash, "A", 1)).toEqual([entry("A", 1)]);
    expect(removeFromStash(stash, "A", 2)).toEqual([]);
    expect(removeFromStash(stash, "A", 3)).toBeNull();
    expect(removeFromStash(stash, "B", 1)).toBeNull();
  });
});

describe("base", () => {
  it("lê a linha e conta a sucata", () => {
    const base = parseBase({ stash: [entry("Sucata", 3, "a"), entry("sucata", 4, "b")] });
    expect(base).toMatchObject({ money: 0, healed: [], log: [] });
    expect(scrapCount(base.stash)).toBe(7);
  });
});

describe("descanso", () => {
  it("fome e sede pioram um degrau e param no vermelho", () => {
    expect(worsen(undefined)).toBe("amarelo");
    expect(worsen("amarelo")).toBe("vermelho");
    expect(worsen("vermelho")).toBe("vermelho");
  });
});

describe("armas", () => {
  const knife = { name: "Faca", range: 1, uses_max: 5, uses_current: 2, mods: [], damage: "" };
  const pistol = { name: "Pistola", range: 8, uses_max: 6, uses_current: 0, mods: [], damage: "" };
  it("conserta arma de perto e fabrica munição para arma de fogo", () => {
    expect(workshopJob(knife)).toBe("consertar");
    expect(workshopJob(pistol)).toBe("municao");
  });
  it("arma inteira ou sem limite de uso fica de fora", () => {
    expect(workshopJob({ ...knife, uses_current: 5 })).toBeNull();
    expect(workshopJob({ ...knife, uses_max: 0, uses_current: 0 })).toBeNull();
  });
});

describe("casas da base", () => {
  it("marca e desmarca junto das imagens do mapa", () => {
    const images: Record<string, string> = {};
    markBase(images, "1,2", true);
    markBase(images, "3,4", true);
    markBase(images, "1,2", false);
    expect([...baseCells(images)]).toEqual(["3,4"]);
  });
});
