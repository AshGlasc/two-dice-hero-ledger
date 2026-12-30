import { describe, expect, it } from "vitest";

import { isUsable, usableText } from "@/lib/act";
import {
  attackConditionPenalty,
  conditionMove,
  defenseConditionPenalty,
  hpState,
  playerCombatStats,
  type AttackOption,
  type Terrain,
} from "@/lib/combat";
import { coverBonus, coverCounts } from "@/lib/cover";
import {
  analysisText,
  canAnalyze,
  fungalWasteText,
  infectionBonus,
  infectionEffect,
  infectionStage,
  rollTaint,
} from "@/lib/infection";
import { sanityAfter, sanityOf } from "@/lib/sanity";

describe("cobertura automática", () => {
  const at = (x: number, y: number) => ({ x, y });
  const table: Terrain = { "4,2": "cover" };
  it("protege quem está atrás do móvel, do lado do tiro", () => {
    expect(coverBonus(table, at(0, 2), at(5, 2))).toBe(2);
    expect(coverBonus(table, at(9, 2), at(5, 2))).toBe(0);
    expect(coverBonus(table, at(0, 2), at(4, 2))).toBe(2);
  });
  it("não conta de perto nem com o móvel longe do alvo", () => {
    expect(coverBonus(table, at(4, 1), at(4, 2))).toBe(0);
    expect(coverBonus(table, at(3, 2), at(8, 2))).toBe(0);
  });
  it("tiros espelhados recebem a mesma cobertura", () => {
    expect(coverBonus({ "6,6": "cover" }, at(7, 6), at(5, 5))).toBe(2);
    expect(coverBonus({ "6,4": "cover" }, at(7, 4), at(5, 5))).toBe(2);
    expect(coverBonus({ "4,4": "cover" }, at(3, 4), at(5, 5))).toBe(2);
  });
  it("só tiro conta: lança, explosão e Vontade não", () => {
    const base: AttackOption = {
      id: "a",
      name: "A",
      kind: "weapon",
      hitBonus: 0,
      hitDice: 2,
      range: 6,
      damage: { count: 1, sides: 6, bonus: 0 },
    };
    expect(coverCounts(base, 5)).toBe(true);
    expect(coverCounts(base, 1)).toBe(false);
    expect(coverCounts({ ...base, range: 1 }, 5)).toBe(false);
    expect(coverCounts(base, null)).toBe(false);
    expect(coverCounts({ ...base, reach: "area" }, 5)).toBe(false);
    expect(coverCounts({ ...base, resistanceType: "Vontade" }, 5)).toBe(false);
    expect(coverCounts({ ...base, range: 2, reach: "corpo-a-corpo" }, 2)).toBe(false);
    expect(coverCounts({ ...base, range: 2, traits: ["corpo"] }, 2)).toBe(false);
  });
  it("quina de parede protege; água não", () => {
    expect(coverBonus({ "4,4": "wall" }, at(1, 1), at(5, 5))).toBe(2);
    expect(coverBonus({ "4,2": "water" }, at(0, 2), at(5, 2))).toBe(0);
  });
});

describe("condições", () => {
  it("cada uma pesa no ataque ou na defesa", () => {
    expect(attackConditionPenalty(["Envenenado"])).toBe(2);
    expect(defenseConditionPenalty(["Envenenado"])).toBe(0);
    expect(attackConditionPenalty(["Cego"])).toBe(2);
    expect(attackConditionPenalty(["Cego"], true)).toBe(4);
    expect(attackConditionPenalty(["Invisível"])).toBe(-2);
    expect(defenseConditionPenalty(["Invisível", "Atordoado"])).toBe(0);
  });
  it("Agarrado não anda e Caído anda metade", () => {
    expect(conditionMove(5, ["Agarrado", "Caído"])).toBe(0);
    expect(conditionMove(5, ["Caído"])).toBe(2);
    expect(conditionMove(1, ["Caído"])).toBe(1);
    expect(conditionMove(5, [])).toBe(5);
  });
  it("mostra o estado do inimigo sem número", () => {
    expect([20, 15, 10, 1, 0].map((hp) => hpState(hp, 20))).toEqual([
      "Ileso",
      "Arranhado",
      "Ferido",
      "Por um fio",
      "Derrubado",
    ]);
  });
});

describe("infecção", () => {
  it("estágio muda as perícias; limpo não muda nada", () => {
    expect(infectionStage({ infection: 0 })).toBeNull();
    expect(infectionStage({})).toBeNull();
    expect(infectionBonus({ infection: 2 }, "percepcao")).toBe(1);
    expect(infectionBonus({ infection: 9 }, "vigor")).toBe(-2);
    expect(infectionEffect({ infection: 1 })).toBe("−1 Vigor");
  });
  it("inicial, parcial, total e depois monstro", () => {
    expect([1, 2, 3, 4].map((infection) => infectionStage({ infection })?.name)).toEqual([
      "contaminação inicial",
      "contaminação parcial",
      "contaminação total",
      "monstro",
    ]);
  });
  it("Sem Fungo tem 20% a mais de PV e sanidade", () => {
    expect(playerCombatStats(3, 4, "none").hp).toBe(17);
    expect(playerCombatStats(3, 4).hp).toBe(14);
    expect(sanityOf({ fungus: "none", sanity_max: 10 })).toBe(7);
    expect(sanityOf({ fungus: "none", sanity_max: 7, sanity_current: 7 })).toBe(7);
    // Recebeu o Nicles Base depois: volta ao limite comum.
    expect(sanityOf({ fungus: "base", sanity_max: 7, sanity_current: 7 })).toBe(6);
    expect(sanityAfter({ fungus: "none", sanity_max: 7, sanity_current: 6 }, 5)).toBe(7);
  });
  it("a análise nunca entrega o contaminado antes da hora", () => {
    const item = { tainted: true, analysis: 0 };
    expect(canAnalyze(item)).toBe(true);
    expect(canAnalyze({ ...item, tainted: false })).toBe(true);
    expect(analysisText(item)).toBe("");
    expect(analysisText({ ...item, analysis: 1 })).toBe("Análise inconclusiva");
    expect(analysisText({ ...item, analysis: 2 })).toBe("Contaminado");
    expect(canAnalyze({})).toBe(false);
  });
  it("chance de contaminação: 0 nunca, 100 sempre", () => {
    expect(rollTaint(0, () => 0)).toBe(false);
    expect(rollTaint(100, () => 0.999)).toBe(true);
    expect(rollTaint(null)).toBe(false);
  });
  it("remédio não é gasto à toa", () => {
    const cure = { name: "Ampola", survival_tag: "Antifúngico" };
    expect(fungalWasteText(cure, { infection: 0 })).toContain("continua na mochila");
    expect(fungalWasteText(cure, { infection: 1 })).toBe("");
    expect(fungalWasteText(cure, { infection: 0 }, ["Infectado"])).toBe("");
    expect(fungalWasteText({ ...cure, heal_hp: 5 }, { infection: 0 })).toBe("");
    const nicles = { name: "Cápsula", survival_tag: "Nicles Base" };
    expect(fungalWasteText(nicles, { fungus: "base" })).not.toBe("");
    expect(fungalWasteText(nicles, { fungus: "none" })).toBe("");
  });
  it("antifúngico é item de usar", () => {
    const item = { name: "Ampola", quantity: 1, survival_tag: "Antifúngico" };
    expect(isUsable(item)).toBe(true);
    expect(usableText(item)).toBe("Cura a infecção");
  });
});
