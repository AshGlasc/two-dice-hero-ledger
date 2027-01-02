import { describe, expect, it } from "vitest";

import { applyXp, levelCost, parseCloseRows, sumParts, unseenCloses, xpParts } from "./xp";

const names: Record<string, string> = { percepcao: "Percepção", vigor: "Vigor" };
const ev = (kind: string, ref: string, label = ref) => ({ kind, ref, label });

describe("XP", () => {
  it("custo de cada nível", () => {
    expect([1, 2, 3, 4, 5].map(levelCost)).toEqual([100, 150, 200, 250, 300]);
  });
  it("sobe um ou vários níveis e guarda a sobra", () => {
    expect(applyXp(1, 0, 99)).toEqual({ level: 1, xp: 99, gained: 0 });
    expect(applyXp(1, 90, 10)).toEqual({ level: 2, xp: 0, gained: 1 });
    expect(applyXp(1, 0, 460)).toEqual({ level: 4, xp: 10, gained: 3 });
    expect(applyXp(5, 20, -50)).toEqual({ level: 5, xp: 20, gained: 0 });
  });
  it("resume os acontecimentos", () => {
    const parts = xpParts(
      [
        ev("enemy", "a", "Capanga"),
        ev("enemy", "b", "Capanga 2"),
        ev("boss", "c", "Chefe"),
        ev("clue", "p:1"),
        ev("skill", "percepcao"),
        ev("skill", "percepcao"),
        ev("skill", "fisico"),
        ev("action", "x", "Convencer Gilba"),
        ev("secret", "s"),
        ev("outra", "z"),
      ],
      (k) => names[k],
    );
    expect(parts.map((p) => p.xp)).toEqual([60, 60, 20, 5, 10, 20]);
    expect(sumParts(parts)).toBe(175);
    expect(parts[0]!.label).toBe("2 × Inimigos derrubados: Capanga, Capanga 2");
  });
  it("junta as cenas não vistas sem perder uma subida antiga", () => {
    const close = (id: number, xp: number, from: number, to: number) => ({
      id,
      created_at: `2027-01-0${id}T00:00:00Z`,
      rows: [{ character_id: "a", xp, level_from: from, level_to: to, points: to - from }],
    });
    const closes = [close(3, 10, 2, 2), close(2, 90, 1, 2), close(1, 40, 1, 1)];
    const all = unseenCloses(closes, "a", null)!;
    expect([all.xp, all.level, all.points, all.scenes.length]).toEqual([140, 2, 1, 3]);
    expect(all.seenUntil).toBe("2027-01-03T00:00:00Z");
    expect(unseenCloses(closes, "a", "2027-01-02T00:00:00Z")!.level).toBeNull();
    expect(unseenCloses(closes, "a", all.seenUntil)).toBeNull();
    expect(unseenCloses(closes, "b", null)).toBeNull();
  });
  it("ignora linhas estragadas", () => {
    expect(parseCloseRows(null)).toEqual([]);
    expect(parseCloseRows([{}, { character_id: "a", level_to: 2 }])).toHaveLength(1);
  });
});
