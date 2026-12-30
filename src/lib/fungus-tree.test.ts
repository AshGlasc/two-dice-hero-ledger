import { describe, expect, it } from "vitest";

import { companionStats } from "@/lib/companion";
import { skillValueFor } from "@/lib/combat";
import { canTurnFungal, fungalVersion } from "@/lib/fungal-items";
import {
  companionLevel,
  hasPerk,
  perkBlock,
  perkByKey,
  perkDependent,
  perkMove,
  PERKS,
  shellReady,
  type PerkKey,
} from "@/lib/fungus-tree";
import type { CatalogItemRow } from "@/lib/give-item";
import { fungalWasteText, itemReacts } from "@/lib/infection";
import { canDeliver } from "@/lib/weapon-mods";

const host = (perks: PerkKey[], over = {}) => ({
  fungus: "base",
  fungus_perks: perks as string[],
  level: 5,
  skill_points: 3,
  ...over,
});
const block = (c: ReturnType<typeof host>, key: PerkKey) => perkBlock(c, perkByKey(key)!);

describe("árvore do fungo", () => {
  it("telepatia custa 2 e a casca custa 1, como o mestre definiu", () => {
    expect(perkByKey("rede")!.cost).toBe(2);
    expect(perkByKey("casca")!.cost).toBe(1);
    expect(new Set(PERKS.map((p) => p.key)).size).toBe(PERKS.length);
  });
  it("só desperta com pontos, nível e a melhoria anterior", () => {
    expect(block(host([]), "rede")).toBeNull();
    expect(block(host([], { skill_points: 1 }), "rede")).toBe("falta 1 ponto");
    expect(block(host([], { skill_points: 0 }), "rede")).toBe("faltam 2 pontos");
    expect(block(host([]), "carne")).toBe("depois de Casca Viva");
    expect(block(host(["casca"]), "carne")).toBeNull();
    expect(block(host([], { level: 4 }), "elo")).toBe("a partir do nível 5");
    expect(block(host(["rede"]), "rede")).toBe("já desperta");
    expect(block(host([], { fungus: "none" }), "rede")).toBe("corpo sem fungo");
    expect(perkDependent(host(["casca", "carne"]), "casca")?.key).toBe("carne");
    expect(perkDependent(host(["casca"]), "casca")).toBeUndefined();
  });
  it("num corpo sem fungo, ou sem a coluna, nada funciona", () => {
    expect(hasPerk(host(["rede"], { fungus: "none" }), "rede")).toBe(false);
    expect(hasPerk({}, "rede")).toBe(false);
    expect(perkMove(host(["tendao"]))).toBe(1);
    expect(perkMove(undefined)).toBe(0);
  });
  it("a casca vale uma vez por combate, para o dono e para o companheiro", () => {
    const owner = host(["casca", "elo", "casca_companheiro"]);
    expect(shellReady({ shell_used: false }, owner)).toBe(true);
    expect(shellReady({ shell_used: true }, owner)).toBe(false);
    expect(shellReady({}, owner)).toBe(false);
    expect(shellReady({ shell_used: false }, undefined, owner)).toBe(true);
    expect(shellReady({ shell_used: false }, undefined, host(["casca"]))).toBe(false);
  });
  it("o elo soma 2 níveis à força do companheiro", () => {
    const beast = { hp_max: 90, defense: 9, attack_bonus: 9 };
    expect(companionStats(beast, companionLevel(host(["elo"]))).hp).toBe(19);
    expect(companionStats(beast, companionLevel(host([]))).hp).toBe(15);
  });
  it("memória e item fúngico entram na perícia; sem fungo, o item não conta", () => {
    const value = (over: object) =>
      skillValueFor(
        {
          characters: [
            {
              id: "a",
              intelecto: 3,
              psique: 3,
              fisico: 3,
              motor: 3,
              energia_atual: 5,
              ...host([]),
              ...over,
            },
          ],
          skills: [],
          body: [],
          backpack: [{ character_id: "a", skill_bonuses: { percepcao: 2 }, fungal: true }],
        } as unknown as Parameters<typeof skillValueFor>[0],
        "a",
        "percepcao",
      );
    expect(value({ fungus_perks: ["memoria"] }) - value({})).toBe(1);
    expect(value({}) - value({ fungus: "none" })).toBe(2);
  });
});

describe("versão fúngica de itens", () => {
  const item = (over: Partial<CatalogItemRow>) =>
    ({
      id: "x",
      created_at: "",
      name: "Curativo",
      description: "Gaze.",
      category: "consumable",
      heal_hp: 0,
      restore_energy: 0,
      temp_shield: 0,
      armor_reduction: 0,
      skill_bonuses: {},
      survival_tag: "",
      mod_key: "",
      taint_chance: 0,
      fungal: false,
      ...over,
    }) as CatalogItemRow;
  it("fica mais forte, marcada e com risco pequeno no que se consome", () => {
    const v = fungalVersion(item({ heal_hp: 4 }));
    expect(v).toMatchObject({
      name: "Curativo de Micélio",
      heal_hp: 6,
      restore_energy: 0,
      fungal: true,
      taint_chance: 10,
    });
    expect(v).not.toHaveProperty("id");
    expect(fungalVersion(item({ survival_tag: "Ração" })).restore_energy).toBe(2);
    expect(
      fungalVersion(item({ name: "Lanterna", category: "equipment", survival_tag: "Iluminação" })),
    ).toMatchObject({ restore_energy: 0, skill_bonuses: { percepcao: 1 } });
    expect(fungalVersion(item({ taint_chance: 70 })).taint_chance).toBe(70);
  });
  it("arma sai com a peça viva; objeto sem número ganha um", () => {
    expect(fungalVersion(item({ category: "weapon" })).mod_key).toBe("micelio");
    expect(fungalVersion(item({ category: "equipment" })).skill_bonuses).toEqual({ percepcao: 1 });
    expect(fungalVersion(item({ category: "equipment", armor_reduction: 2 }))).toMatchObject({
      armor_reduction: 3,
      skill_bonuses: {},
    });
  });
  it("não vale para remédio, peça, cenário ou item já vivo", () => {
    expect(canTurnFungal(item({ heal_hp: 4 }))).toBe(true);
    expect(canTurnFungal(item({ name: "Kretek" }))).toBe(false);
    expect(canTurnFungal(item({ survival_tag: "Antifúngico" }))).toBe(false);
    expect(canTurnFungal(item({ mod_key: "neural" }))).toBe(false);
    expect(canTurnFungal(item({ category: "scenery" }))).toBe(false);
    expect(canTurnFungal(item({ fungal: true }))).toBe(false);
  });
  it("só é entregue com o fungo liberado e só reage em quem tem fungo", () => {
    expect(canDeliver({ fungal: true }, false)).toBe(false);
    expect(canDeliver({ fungal: true }, true)).toBe(true);
    expect(itemReacts({ fungal: true }, { fungus: "none" })).toBe(false);
    expect(
      fungalWasteText({ name: "Curativo", fungal: true, heal_hp: 6 }, { fungus: "none" }),
    ).toContain("não reage");
  });
});
