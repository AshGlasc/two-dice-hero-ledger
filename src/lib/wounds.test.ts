import { describe, expect, it } from "vitest";

import { skillValueFor } from "./combat";
import {
  characterWounds,
  parseWounds,
  partOfTarget,
  severeCondition,
  woundAfterHit,
  woundPenalties,
  woundSummary,
  woundThreshold,
  worstWound,
} from "./wounds";

describe("ferimentos", () => {
  it("um quarto do PV fere, entre 3 e 8", () => {
    expect([4, 12, 20, 300].map(woundThreshold)).toEqual([3, 3, 5, 8]);
  });
  it("arranhão não fere, golpe forte fere, o dobro ou o segundo golpe deixa grave", () => {
    expect(woundAfterHit(0, 2, 12)).toBeNull();
    expect(woundAfterHit(0, 3, 12)).toBe(1);
    expect(woundAfterHit(0, 6, 12)).toBe(2);
    expect(woundAfterHit(1, 3, 12)).toBe(2);
    expect(woundAfterHit(2, 3, 12)).toBe(2);
    expect(woundAfterHit(1, 2, 12)).toBeNull();
  });
  it("sem mirar, o golpe pega no tronco", () => {
    expect(partOfTarget("general")).toBe("tronco");
    expect(severeCondition("tronco")).toBe("Sangrando");
    expect(severeCondition("perna_esq")).toBe("Caído");
    expect(severeCondition("cabeca")).toBe("Atordoado");
    expect(severeCondition("braco_dir")).toBeNull();
  });
  it("dois braços feridos não somam e inimigo com braço grave perde 2", () => {
    expect(woundPenalties({ braco_dir: 1, braco_esq: 2 }).attack).toBe(1);
    expect(woundPenalties({ braco_esq: 2 }, true).attack).toBe(2);
    expect(woundPenalties({ perna_dir: 1, tronco: 2, cabeca: 1 })).toEqual({
      attack: 0,
      defense: 1,
      mental: 1,
      move: 1,
    });
    expect(woundSummary({})).toBe("");
  });
  it("ignora dados estranhos do banco", () => {
    expect(parseWounds({ cabeca: 9, tronco: 1, rabo: 2 })).toEqual({ tronco: 1 });
    expect(parseWounds(null)).toEqual({});
  });
  it("curativo trata a parte pior", () => {
    expect(worstWound({ cabeca: 1, perna_esq: 2 })).toBe("perna_esq");
    expect(worstWound({})).toBeNull();
  });
  it("cabeça ferida tira 1 só das perícias mentais", () => {
    const character = {
      id: "c",
      intelecto: 3,
      psique: 3,
      fisico: 3,
      motor: 3,
      energia_atual: 5,
      hunger_state: "satisfeito",
      thirst_state: "satisfeito",
    };
    const body = [{ character_id: "c", part_key: "cabeca", state: 1 }];
    const group = { characters: [character], skills: [], backpack: [], body } as never;
    expect(characterWounds(body, "c")).toEqual({ cabeca: 1 });
    expect(skillValueFor(group, "c", "logica")).toBe(2);
    expect(skillValueFor(group, "c", "vigor")).toBe(3);
  });
});
