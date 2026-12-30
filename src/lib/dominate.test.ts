import { describe, expect, it } from "vitest";

import { attackOptionsForCharacter, planNextTurn, sameSide, sortByInitiative } from "@/lib/combat";
import { companionOwner } from "@/lib/companion";
import { DOMINATED, dominateBlock, dominatePatch, isDominated, SHUT_MIND } from "@/lib/dominate";
import { perkByKey } from "@/lib/fungus-tree";
import { applyManeuver, maneuversFor } from "@/lib/maneuvers";
import type { GroupData } from "@/lib/rpg-queries";
import { graftPerk, installBlock, modByKey } from "@/lib/weapon-mods";

const fighter = (id: string, initiative: number, over: object = {}) => ({
  id,
  kind: "monster",
  character_id: null as string | null,
  controller_id: null as string | null,
  initiative,
  created_at: id,
  hp_current: 10,
  conditions: [] as string[],
  condition_durations: {},
  defending: false,
  ...over,
});
const hero = fighter("h", 10, { kind: "character", character_id: "c" });
const option = (traits: string[], over: object = {}) =>
  attackOptionsForCharacter(
    {
      characters: [
        {
          id: "c",
          fisico: 4,
          motor: 5,
          intelecto: 1,
          psique: 2,
          level: 1,
          fungus: "base",
          ...over,
        },
      ],
      skills: [],
      backpack: [],
      body: [],
      weapons: [
        {
          id: "w",
          character_id: "c",
          name: "Arma",
          damage: "1d6",
          range: traits.includes("corpo") ? 1 : 4,
          uses_max: 0,
          uses_current: 0,
          hand_slot: "right",
          skill_key: "ferramenta_fisica",
          traits,
          mods: ["dominador"],
        },
      ],
    } as unknown as GroupData,
    "c",
  ).find((o) => o.id === "w")!;
const own = (traits: string[], over: object = {}) =>
  maneuversFor(option(traits, over))
    .filter((m) => /domin|raizes|nuvem/.test(m.key))
    .map((m) => m.key);

describe("domínio", () => {
  it("custa 3 pontos e cresce em qualquer arma", () => {
    expect(perkByKey("dominio")!.cost).toBe(3);
    expect(graftPerk("dominador")).toBe("dominio");
    expect(graftPerk("sangue")).toBe("enxerto");
    for (const traits of [["corpo"], ["fogo"], ["distancia"]])
      expect(
        installBlock(
          { name: "x", range: 1, uses_max: 0, damage: "1d6", traits, mods: [] },
          modByKey("dominador")!,
        ),
      ).toBeNull();
  });
  it("cada tipo de arma tem os golpes dela, e Sem Fungo não tem nenhum", () => {
    expect(own(["corpo", "lamina"])).toEqual(["corte_dominador", "raizes"]);
    expect(own(["corpo"])).toEqual(["golpe_dominador", "raizes"]);
    expect(own(["fogo"])).toEqual(["disparo_dominador", "nuvem_branca"]);
    expect(own(["distancia"])).toEqual(["arremesso_dominador", "nuvem_branca"]);
    expect(own(["corpo"], { fungus: "none" })).toEqual([]);
  });
  it("dominar é Sugestão contra a mente, sem dano", () => {
    const o = option(["fogo", "atordoa", "critico"]);
    expect(applyManeuver(o, "disparo_dominador")).toMatchObject({
      dominates: true,
      hitBonus: 2,
      skillKey: "sugestao",
      resistanceType: "Vontade",
      noDamage: true,
      effectCondition: "none",
      living: false,
      critFrom: 12,
      energyCost: 4,
    });
  });
  it("não pega em aliado, em mente fechada, fora da luta, nem em dois de uma vez", () => {
    const foe = fighter("m", 5);
    const other = fighter("n", 4, dominatePatch("c", []));
    expect(dominateBlock(hero, foe, [hero, foe], true)).toBeNull();
    expect(dominateBlock(hero, foe, [hero, foe], false)).not.toBeNull();
    expect(dominateBlock(hero, foe, [hero, foe, other], true)).toMatch(/já existe/);
    expect(dominateBlock(hero, foe, [foe, { ...other, hp_current: 0 }], true)).toBeNull();
    expect(dominateBlock(hero, { ...foe, conditions: [SHUT_MIND] }, [], true)).toMatch(/fechada/);
    expect(dominateBlock(hero, { ...foe, controller_id: "z" }, [], true)).not.toBeNull();
    expect(dominateBlock(hero, hero, [], true)).not.toBeNull();
  });
  it("obedece só até o fim da própria vez e não cede de novo", () => {
    const m = fighter("m", 5, dominatePatch("c", ["Cego"]));
    expect(sameSide(m, hero)).toBe(true);
    const before = planNextTurn([hero, m], "h", 1);
    expect(before.currentId).toBe("m");
    expect(before.patches).toEqual([]);
    const after = planNextTurn([hero, m], "m", 1);
    expect(after.patches).toEqual([
      { id: "m", patch: { controller_id: null, conditions: ["Cego", SHUT_MIND] } },
    ]);
  });
  it("sem a marca, por gravação velha de outro aparelho, ainda é solto", () => {
    const lost = fighter("m", 5, { controller_id: "c", conditions: ["Cego", SHUT_MIND] });
    expect(planNextTurn([hero, lost], "m", 1).patches[0]!.patch).toEqual({ controller_id: null });
    expect(isDominated({ controller_id: null, conditions: [SHUT_MIND] })).toBe(false);
  });
  it("empatado com o dono, não fura a fila", () => {
    const x = fighter("m1", 10);
    const m = fighter("m2", 10, dominatePatch("c", []));
    expect(sortByInitiative([hero, x, m]).map((f) => f.id)).toEqual(["h", "m1", "m2"]);
  });
  it("cair antes de agir também solta; aliado de verdade continua aliado", () => {
    const dead = fighter("m", 5, { ...dominatePatch("c", []), hp_current: 0 });
    expect(planNextTurn([hero, dead], "h", 1).patches[0]!.patch.controller_id).toBeNull();
    const ally = fighter("a", 5, { controller_id: "c" });
    expect(planNextTurn([hero, ally], "a", 1).patches).toEqual([]);
  });
  it("da mesma espécie do companheiro, não vira companheiro", () => {
    const owner = { id: "c", level: 5, companion_id: "gilba" };
    const x = { monster_id: "gilba", controller_id: "c" };
    expect(companionOwner(x, [owner])).toBe(owner);
    expect(companionOwner({ ...x, conditions: [DOMINATED] }, [owner])).toBeNull();
  });
});
