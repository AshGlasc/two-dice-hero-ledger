import { describe, expect, it } from "vitest";

import { parseCluePoints } from "@/lib/clues";
import { attackOptionsForMonster } from "@/lib/combat";
import { dilemmaProblem, parseOptions, parseOutcome } from "@/lib/dilemmas";
import { infectedMonster, READY_INFECTED } from "@/lib/infected";
import { READY_SCENES, scenePatch } from "@/lib/map-scenes";
import { isFungal } from "@/lib/monster-nature";
import { isNpc, publicDescription } from "@/lib/npc-generator";
import { OPENING_SCENE, openingCast, openingDilemma } from "@/lib/opening";
import { ALL_SKILLS } from "@/lib/skills";

describe("infectados prontos", () => {
  it("ficam mais perigosos a cada estágio e todos infectam", () => {
    const rows = READY_INFECTED.map((r) => r.row);
    for (const key of ["hp_max", "attack_bonus", "motor"] as const)
      expect(rows.map((r) => r[key])).toEqual(rows.map((r) => r[key]).sort((a, b) => a - b));
    for (const row of rows) {
      const attacks = attackOptionsForMonster("m", row.attacks, row.attack_bonus);
      expect(attacks.length).toBeGreaterThan(1);
      expect(attacks.some((a) => a.effectCondition === "infected" || a.infects)).toBe(true);
      expect(isFungal({ id: "m", attacks: row.attacks })).toBe(true);
    }
  });
  it("quem levanta continua com a ficha de sempre", () => {
    expect(infectedMonster("Raka", "")).toMatchObject({ hp_max: 16, defense: 8, attack_bonus: 2 });
  });
});

describe("abertura no bar", () => {
  const scene = READY_SCENES.find((s) => s.name === OPENING_SCENE)!;

  it("os pontos de investigação são lidos inteiros e ficam em casas do mapa", () => {
    const patch = scenePatch(scene);
    const points = parseCluePoints(JSON.parse(JSON.stringify(patch.clue_points)));
    expect(Object.keys(points)).toHaveLength(4);
    for (const [cell, point] of Object.entries(points)) {
      expect(scene.tile_images[`${cell}/piso`], cell).toBeTruthy();
      expect(point.readings).toHaveLength(scene.clues[cell]!.readings.length);
    }
    const ids = (p: typeof patch) => Object.values(p.clue_points).map((c) => c.id);
    expect(ids(scenePatch(scene))).not.toEqual(ids(patch));
  });
  it.each(["Bar na quarentena", "Warung na esquina"])(
    "%s: sem abrir a porta, não se sai",
    (name) => {
      const s = READY_SCENES.find((x) => x.name === name)!;
      const street = s.rows - 1;
      const seen = new Set(["6,6"]);
      for (const cell of seen) {
        const [x, y] = cell.split(",").map(Number) as [number, number];
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const next = `${x + dx},${y + dy}`;
          if (s.tile_images[`${next}/piso`] && s.terrain[next] !== "wall") seen.add(next);
        }
      }
      expect(seen.size).toBeGreaterThan(20);
      expect([...seen].filter((cell) => cell.endsWith(`,${street}`))).toEqual([]);
    },
  );
  it("o elenco não conta segredos aos jogadores", () => {
    const cast = openingCast();
    expect(new Set(cast.map((m) => m.name)).size).toBe(cast.length);
    for (const npc of cast.filter((m) => isNpc(m.description ?? "")))
      expect(publicDescription(npc.description!)).not.toMatch(
        /ADB|câmara|irmão|queimar|Kalimantan|Executivo|Soldado da|quando mente/,
      );
  });
  it("cada opção puxa para um lado diferente, sem contar isso aos jogadores", () => {
    const d = openingDilemma();
    const sides = parseOptions(d.options).map((o) => parseOutcome(d.outcomes, o.id).side);
    expect([...sides].sort()).toEqual(["ianque", "neutro", "sov"]);
    expect(JSON.stringify(d.options)).not.toMatch(/side|sov|ianque/);
  });
  it("o dilema é válido e nasce como rascunho", () => {
    const d = openingDilemma();
    const options = parseOptions(d.options);
    expect(d.status).toBe("draft");
    expect(dilemmaProblem(d.situation, options)).toBeNull();
    for (const o of options) {
      expect(!o.skill_key || ALL_SKILLS.some((s) => s.key === o.skill_key)).toBe(true);
      expect(parseOutcome(d.outcomes, o.id)).toMatchObject({ mark: true });
      expect(parseOutcome(d.outcomes, o.id).price).not.toBe("");
    }
  });
});
