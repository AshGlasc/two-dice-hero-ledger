import { describe, expect, it } from "vitest";

import type { AttackOption } from "@/lib/combat";
import { infectedMonster } from "@/lib/infected";
import { monsterBodyTargetOptions, monsterBodyType } from "@/lib/monster-body";
import {
  customTraitsOf,
  isFungal,
  MONSTER_TRAITS,
  NATURES,
  traitAttack,
  traitsOf,
  withTraits,
} from "@/lib/monster-nature";
import type { Monster } from "@/lib/rpg-queries";

const monster = (patch: Partial<Monster> = {}) =>
  ({
    id: "m",
    attacks: "",
    attack_bonus: 2,
    defense: 8,
    armor_head: 0,
    armor_torso: 1,
    armor_arms: 0,
    armor_legs: 0,
    motor: 1,
    intelecto: 1,
    psique: 1,
    nature: "human",
    traits: [],
    ...patch,
  }) as Monster;

const bite: AttackOption = {
  id: "b",
  name: "Mordida",
  kind: "custom",
  hitBonus: 2,
  hitDice: 2,
  range: 1,
  damage: { count: 1, sides: 6, bonus: 0 },
};

describe("tipo e traços do monstro", () => {
  it("cada tipo tem quatro traços e nenhuma chave repetida", () => {
    for (const n of NATURES)
      expect(MONSTER_TRAITS.filter((t) => t.nature === n.key)).toHaveLength(4);
    expect(new Set(MONSTER_TRAITS.map((t) => t.key)).size).toBe(MONSTER_TRAITS.length);
  });
  it("soma na ficha e parte do padrão quando o valor não foi definido", () => {
    const human = withTraits(monster({ traits: ["treinado", "agil", "colete", "sangue_frio"] }));
    expect(human).toMatchObject({ attack_bonus: 3, defense: 9, armor_torso: 3, armor_head: 0 });
    expect(human.psique).toBe(5);
    expect(withTraits(monster({ nature: "animal", traits: ["corrida", "couro"] }))).toMatchObject({
      motor: 5,
      armor_head: 1,
      armor_torso: 2,
    });
  });
  it("traço de outro tipo não vale; texto do mestre não muda número", () => {
    const m = monster({ nature: "animal", traits: ["treinado", "teme a luz"] });
    expect(traitsOf(m)).toEqual([]);
    expect(customTraitsOf(m)).toEqual(["teme a luz"]);
    expect(withTraits(m)).toBe(m);
  });
  it("presas sangram sem apagar o efeito do golpe; esporos infectam; tiro não", () => {
    const beast = monster({ nature: "animal", traits: ["presas"] });
    expect(traitAttack(bite, beast).effectCondition).toBe("bleeding");
    expect(traitAttack({ ...bite, effectCondition: "fear" }, beast).effectCondition).toBe("fear");
    expect(traitAttack({ ...bite, range: 6 }, beast).effectCondition).toBeUndefined();
    expect(traitAttack(bite, monster({ nature: "fungal", traits: ["esporos"] })).infects).toBe(
      true,
    );
  });
  it("é fúngico pelo tipo ou pela mordida que infecta", () => {
    expect(isFungal(monster({ nature: "fungal" }))).toBe(true);
    expect(isFungal(monster())).toBe(false);
    expect(isFungal(undefined)).toBe(false);
    expect(isFungal(monster({ attacks: infectedMonster("Raka", "").attacks }))).toBe(true);
  });
  it("corpos novos têm onde mirar", () => {
    expect(monsterBodyType("beast")).toBe("beast");
    expect(monsterBodyType("toString")).toBe("human");
    expect(monsterBodyTargetOptions(["Chapéu", "Tronco", "Raízes"]).map((o) => o.target)).toEqual([
      "head",
      "torso",
      "left_leg",
    ]);
  });
});
