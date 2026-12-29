import { describe, expect, it } from "vitest";

import { planNextTurn } from "@/lib/combat";
import {
  afterTry,
  causeOf,
  downedText,
  itemAtRisk,
  parseDowned,
  runsOut,
  SEQUELAS,
  sequelaFor,
  type Downed,
} from "@/lib/downed";
import { scarBonus } from "@/lib/sanity";

const down = (over: Partial<Downed> = {}): Downed => ({
  until: 4,
  part: "tronco",
  cause: "comum",
  ...over,
});

describe("Caído em 0 PV", () => {
  it("lê o que está no banco e ignora lixo", () => {
    expect(parseDowned(null)).toBeNull();
    expect(parseDowned(undefined)).toBeNull();
    expect(parseDowned({ until: null, part: "cabeca", cause: "x" })).toEqual({
      until: null,
      part: "cabeca",
      cause: "comum",
    });
  });

  it("dá três rodadas inteiras depois da queda e morre na seguinte", () => {
    expect([1, 2, 3, 4].some((r) => runsOut(down(), r))).toBe(false);
    expect(runsOut(down(), 5)).toBe(true);
    expect(runsOut(down({ until: null }), 99)).toBe(false);
    expect(runsOut(down({ dead: true }), 5)).toBe(false);
    expect(downedText(down(), 1)).toBe("Caído · 3 rodadas");
    expect(downedText(down(), null)).toBe("Caído");
    expect(downedText(down(), 4)).toBe("Caído · última rodada");
  });

  it("marca a rolagem da rodada e o duplo 1 encurta o prazo, sem matar na hora", () => {
    expect(afterTry(down(), 2, false)).toMatchObject({ tried: 2, until: 4 });
    expect(afterTry(down(), 2, true)).toMatchObject({ tried: 2, until: 3 });
    expect(afterTry(down(), 4, true)).toMatchObject({ until: 4 });
  });

  it("descobre a causa pelo golpe", () => {
    expect(causeOf("tiro", false, true)).toBe("fungo");
    expect(causeOf("mental", true, false)).toBe("mental");
    expect(causeOf("explosao", false, false)).toBe("queimadura");
    expect(causeOf("corte", false, false)).toBe("comum");
  });

  it("dá a sequela do membro atingido e nunca repete", () => {
    expect(sequelaFor(down({ part: "cabeca" }), [])?.key).toBe("seq_vista");
    expect(sequelaFor(down({ part: "braco_esq" }), [])?.key).toBe("seq_mao");
    expect(sequelaFor(down({ part: "perna_dir" }), [])?.key).toBe("seq_perna");
    expect(sequelaFor(down({ cause: "fungo" }), [])?.key).toBe("seq_micelio");
    expect(sequelaFor(down({ part: "cabeca" }), ["seq_vista"])?.key).toBe("seq_mao");
    expect(sequelaFor(down({ cause: "mental" }), ["seq_eco"])?.key).toBe("seq_vista");
    expect(
      sequelaFor(
        down(),
        SEQUELAS.map((s) => s.key),
      ),
    ).toBeNull();
  });

  it("a sequela tira 1 da perícia, sem dar nada em troca", () => {
    const c = { scars: ["seq_vista"] };
    expect(scarBonus(c, "percepcao")).toBe(-1);
    expect(scarBonus(c, "vigor")).toBe(0);
  });

  it("só fogo e explosão levam item, nunca o equipado nem um arquivo", () => {
    const item = (id: string, over = {}) => ({ id, equipped: false, quantity: 1, ...over });
    const bag = [item("a", { equipped: true }), item("b", { document_id: "d" }), item("c")];
    expect(itemAtRisk(bag, "comum")).toBeNull();
    expect(itemAtRisk(bag, "queimadura", () => 0.99)?.id).toBe("c");
    expect(itemAtRisk(bag.slice(0, 2), "queimadura")).toBeNull();
  });
});

describe("Prazo na fila", () => {
  const x = (id: string, initiative: number, over = {}) => ({
    id,
    kind: "character",
    initiative,
    created_at: "2026-01-01",
    hp_current: 5,
    conditions: [],
    condition_durations: {},
    defending: false,
    ...over,
  });

  it("quem estoura o prazo morre na virada da rodada e perde a vez", () => {
    const list = [x("a", 9, { hp_current: 0, downed: down({ until: 1 }) }), x("b", 5)];
    const next = planNextTurn(list, "b", 1);
    expect(next).toMatchObject({ currentId: "b", round: 2 });
    expect(next.patches.find((p) => p.id === "a")?.patch.downed).toMatchObject({ dead: true });
  });

  it("caído dentro do prazo continua tendo a vez, para resistir", () => {
    const list = [x("a", 9, { hp_current: 0, downed: down({ until: 3 }) }), x("b", 5)];
    const next = planNextTurn(list, "b", 1);
    expect(next.currentId).toBe("a");
    expect(next.patches).toEqual([]);
  });

  it("morto fica fora da fila", () => {
    const list = [x("a", 9), x("m", 7, { hp_current: 0, downed: down({ dead: true }) }), x("b", 5)];
    expect(planNextTurn(list, "a", 1).currentId).toBe("b");
  });
});
