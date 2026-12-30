import { describe, expect, it } from "vitest";

import type { Combatant, Monster } from "@/lib/rpg-queries";
import { bareItems, EMPTY_SCENE, freeCell, npcsOnMap, parseScene, planScene } from "@/lib/scenes";

const wall = "wall" as const;
const grid = { cols: 3, rows: 1, terrain: { "1,0": wall } };
const monster = (id: string, name: string) =>
  ({
    id,
    name,
    hp_max: 9,
    defense: 8,
    attack_bonus: 2,
    initiative_bonus: 1,
    traits: [],
  }) as unknown as Monster;
const token = (id: string, patch: Partial<Combatant>) =>
  ({
    id,
    name: id,
    kind: "monster",
    monster_id: "m",
    controller_id: null,
    hp_current: 5,
    pos_x: 0,
    pos_y: 0,
    ...patch,
  }) as Combatant;

describe("cenas do mestre", () => {
  it("valor estragado ou vazio vira cena vazia", () => {
    expect(parseScene(null)).toEqual(EMPTY_SCENE);
    expect(parseScene({ npcs: [{}, 3], dilemmas: "x", tile_notes: [], read: 4 })).toEqual(
      EMPTY_SCENE,
    );
  });

  it("guarda só os NPCs do mestre que estão de pé", () => {
    const all = [
      token("vivo", { pos_x: 2 }),
      token("caido", { hp_current: 0 }),
      token("companheiro", { controller_id: "c1" }),
      token("jogador", { kind: "character", monster_id: null }),
    ];
    expect(npcsOnMap(all)).toEqual([{ monster_id: "m", name: "vivo", x: 2, y: 0 }]);
  });

  it("a casa livre mais perto pula parede e gente", () => {
    expect(freeCell(grid, new Set(), { x: 1, y: 0 })).toEqual({ x: 0, y: 0 });
    expect(freeCell(grid, new Set(["0,0"]), { x: 0, y: 0 })).toEqual({ x: 2, y: 0 });
    expect(freeCell(grid, new Set(["0,0", "2,0"]))).toBeNull();
  });

  it("NPC entra com a ficha, nome repetido ganha número e apagado é avisado", () => {
    const plan = planScene(
      { cols: 4, rows: 2, terrain: {} },
      {
        npcs: [
          { monster_id: "m1", name: "Capanga", x: null, y: null },
          { monster_id: "m1", name: "Capanga", x: 2, y: 1 },
          { monster_id: "sumiu", name: "Hale", x: 0, y: 0 },
        ],
      },
      [],
      [monster("m1", "Capanga")],
      [],
    );
    expect(plan.enter.map((c) => c.name)).toEqual(["Capanga", "Capanga 2"]);
    // Quem tem casa marcada escolhe primeiro.
    expect(plan.enter[0]).toMatchObject({ pos_x: 2, pos_y: 1, hp_current: 9, kind: "monster" });
    expect([plan.enter[1]!.pos_x, plan.enter[1]!.pos_y]).not.toEqual([2, 1]);
    expect(plan.missing).toEqual(["Hale"]);
  });

  it("personagem em cima de parede ou fora do mapa novo muda para perto; fora do mapa continua fora", () => {
    const plan = planScene(
      grid,
      { npcs: [] },
      [
        token("na-parede", { pos_x: 1 }),
        token("longe", { pos_x: 9, pos_y: 9 }),
        token("sem-casa", { pos_x: null, pos_y: null }),
      ],
      [],
      [],
    );
    expect(plan.move).toEqual([
      { id: "na-parede", pos_x: 0, pos_y: 0 },
      { id: "longe", pos_x: 2, pos_y: 0 },
    ]);
  });

  it("arma derrubada e números do banco não entram na cena", () => {
    const row = { id: "1", created_at: "x", name: "Baú", x: 1, y: 2, weapon_id: null };
    expect(bareItems([row, { ...row, weapon_id: "w" }])).toEqual([
      { name: "Baú", x: 1, y: 2, weapon_id: null },
    ]);
    expect(bareItems(null)).toEqual([]);
  });
});
