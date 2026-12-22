import { describe, expect, it } from "vitest";

import { planNextTurn } from "@/lib/combat";

const fighter = (id: string, initiative: number, extra: object = {}) => ({
  id,
  initiative,
  created_at: "2026-01-01",
  kind: "monster",
  hp_current: 10,
  conditions: [] as string[],
  condition_durations: {} as unknown,
  defending: false,
  ...extra,
});

describe("planNextTurn", () => {
  it("desconta a duração a cada rodada e remove a condição no fim", () => {
    const cego = { conditions: ["Cego"], condition_durations: { Cego: 2 } };
    const first = planNextTurn([fighter("a", 9, cego)], "a", 1);
    expect(first.round).toBe(2);
    expect(first.patches).toEqual([{ id: "a", patch: { condition_durations: { Cego: 1 } } }]);

    const last = { conditions: ["Cego", "Caído"], condition_durations: { Cego: 1 } };
    expect(planNextTurn([fighter("a", 9, last)], "a", 2).patches).toEqual([
      { id: "a", patch: { condition_durations: {}, conditions: ["Caído"] } },
    ]);
  });

  it("não mexe nas durações no meio da rodada", () => {
    const b = fighter("b", 5, { conditions: ["Cego"], condition_durations: { Cego: 2 } });
    expect(planNextTurn([fighter("a", 9), b], "a", 1).patches).toEqual([]);
  });

  it("pula o monstro que acabou de morrer", () => {
    const list = [fighter("a", 9), fighter("b", 5, { hp_current: 0 }), fighter("c", 1)];
    expect(planNextTurn(list, "a", 1).currentId).toBe("c");
  });

  it("junta tudo em um ajuste só: Hesitante e condição vencida saem juntos", () => {
    const a = fighter("a", 9, {
      conditions: ["Hesitante", "Cego"],
      condition_durations: { Cego: 1 },
      defending: true,
    });
    expect(planNextTurn([a], "a", 1).patches).toEqual([
      { id: "a", patch: { condition_durations: {}, conditions: [], defending: false } },
    ]);
  });
});
