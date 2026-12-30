import { describe, expect, it } from "vitest";

import { attackOptionsForCharacter, awakeWeapon, skillValueFor } from "@/lib/combat";
import { attackToWeaponPayload } from "@/lib/custom-attacks";
import { canCultivate, cultivateBlock } from "@/lib/cultivate";
import type { BackpackItem, Character, Weapon } from "@/lib/rpg-queries";
import { MOD_PIECES } from "@/lib/starter-catalog";
import { ignoresCover, talentBlock, talentCost, talentLevel } from "@/lib/talents";
import { bloodReload, installBlock, isGraft, modByKey, modEffects } from "@/lib/weapon-mods";

const hero = (over: object = {}) =>
  ({
    id: "c",
    name: "Ayu",
    fungus: "base",
    fungus_perks: [],
    talents: [],
    level: 1,
    skill_points: 3,
    died_at: null,
    energia_atual: 5,
    intelecto: 2,
    psique: 2,
    fisico: 3,
    motor: 3,
    ...over,
  }) as unknown as Character;
const weapon = (over: object = {}) =>
  ({
    id: "w",
    character_id: "c",
    name: "Pistola",
    weapon_type: "Pistola",
    damage: "2d6",
    ammo: "",
    notes: "",
    skill_key: "ferramenta_fisica",
    range: 4,
    uses_max: 6,
    uses_current: 0,
    hand_slot: "right",
    image_url: "",
    traits: ["fogo"],
    mods: [],
    ...over,
  }) as unknown as Weapon;
const group = (c: Character, weapons: Weapon[] = []) => ({
  characters: [c],
  skills: [],
  backpack: [],
  body: [],
  weapons,
});
const options = (c: Character, weapons: Weapon[] = []) =>
  attackOptionsForCharacter(group(c, weapons) as never, "c");

describe("talentos", () => {
  it("sobe até III, cobrando 1, 1 e 2 pontos", () => {
    expect([0, 1, 2].map(talentCost)).toEqual([1, 1, 2]);
    expect(talentBlock(hero(), "forca")).toBeNull();
    expect(talentBlock(hero({ skill_points: 0 }), "forca")).toBe("falta 1 ponto");
    const two = hero({ talents: ["forca", "aguia", "forca"], skill_points: 1 });
    expect(talentLevel(two, "forca")).toBe(2);
    expect(talentBlock(two, "forca")).toBe("falta 1 ponto");
    expect(talentBlock(hero({ talents: ["forca", "forca", "forca"] }), "forca")).toBe(
      "nível máximo",
    );
    expect(talentBlock(hero({ died_at: "2026" }), "forca")).toBe("personagem morto");
  });
  it("vale para corpo sem fungo e não quebra sem a coluna", () => {
    const none = hero({ fungus: "none", talents: ["forca"] });
    expect(talentBlock(none, "forca")).toBeNull();
    expect(options(none)[0]!.damage.bonus - options(hero())[0]!.damage.bonus).toBe(1);
    expect(talentLevel({}, "forca")).toBe(0);
    expect(talentLevel(undefined, "leitura")).toBe(0);
  });
  it("Força Bruta só no corpo a corpo, Olhos de Águia só à distância", () => {
    const c = hero({ talents: ["forca", "forca", "aguia", "aguia", "aguia"] });
    const knife = weapon({ id: "k", range: 1, uses_max: 0, traits: ["corpo"], damage: "1d6" });
    const find = (who: Character, id: string) =>
      options(who, [weapon(), knife]).find((o) => o.id === id)!;
    expect(find(c, "k").damage.bonus - find(hero(), "k").damage.bonus).toBe(2);
    expect(find(c, "k").range).toBe(1);
    expect(find(c, "w").damage.bonus).toBe(find(hero(), "w").damage.bonus);
    expect(find(c, "w").range - find(hero(), "w").range).toBe(2);
    expect(ignoresCover(c)).toBe(true);
    expect(ignoresCover(hero({ talents: ["aguia", "aguia"] }))).toBe(false);
  });
  it("golpe especial de perto não ganha alcance; ligado a arma de perto, ganha a força", () => {
    const knife = weapon({ id: "k", range: 1, uses_max: 0, traits: ["corpo"], damage: "1d6" });
    const row = weapon({
      ...attackToWeaponPayload({
        name: "Rabada",
        skillKey: "ferramenta_fisica",
        turnsCost: 1,
        diceCount: 2,
        status: "approved",
        damageFormula: "1d6",
        reach: "corpo-a-corpo",
        range: 2,
        linkedWeaponId: "k",
      }),
      id: "s",
    });
    const find = (who: Character) => options(who, [knife, row]).find((o) => o.id === "s")!;
    const strong = find(hero({ talents: ["forca", "aguia", "aguia"] }));
    expect(strong.range).toBe(find(hero()).range);
    expect(strong.damage.bonus - find(hero()).damage.bonus).toBe(1);
  });
  it("não mexe no valor das perícias", () => {
    const all = ["inspecionar", "forca", "aguia", "leitura"];
    const value = (c: Character) => skillValueFor(group(c) as never, "c", "percepcao");
    expect(value(hero({ talents: all }))).toBe(value(hero()));
  });
});

describe("enxertos", () => {
  it("só em arma de fogo, um por arma, e nunca como peça do catálogo", () => {
    const sight = modByKey("mira_viva")!;
    const blood = modByKey("sangue")!;
    expect(installBlock(weapon(), sight)).toBeNull();
    expect(installBlock(weapon({ mods: ["mira_viva"] }), blood)).not.toBeNull();
    expect(installBlock(weapon({ traits: ["corpo"], range: 1 }), sight)).not.toBeNull();
    expect(installBlock(weapon({ uses_max: 0 }), blood)).not.toBeNull();
    expect(MOD_PIECES.some((p) => isGraft(p.mod_key as never))).toBe(false);
    expect(modEffects(weapon({ mods: ["mira_viva"] })).living).toMatchObject({
      findsInfected: true,
      living: true,
    });
  });
  it("sangue vira até 3 munições, sem derrubar ninguém nem passar do pente", () => {
    const w = (uses_current: number, mods = ["sangue"]) => weapon({ uses_current, mods });
    expect(bloodReload(w(0), 10)).toBe(3);
    expect(bloodReload(w(5), 10)).toBe(6);
    expect(bloodReload(w(6), 10)).toBeNull();
    expect(bloodReload(w(0), 3)).toBe(3);
    expect(bloodReload(w(0), 2)).toBeNull();
    expect(bloodReload(w(0, []), 10)).toBeNull();
    expect(bloodReload(w(6, ["sangue", "pente"]), 10)).toBe(9);
  });
});

it("na mão de quem não tem fungo, o carregador não bebe", () => {
  const w = weapon({ mods: ["sangue", "pente"] });
  expect(bloodReload(awakeWeapon(w, { fungus: "none" }), 10)).toBeNull();
  expect(bloodReload(awakeWeapon(w, { fungus: "base" }), 10)).toBe(3);
  expect(modEffects(awakeWeapon(w, { fungus: "none" })).usesMax).toBe(9);
});

describe("cultivo", () => {
  const food = (over: object = {}) =>
    ({
      id: "i",
      name: "Ração",
      category: "consumable",
      survival_tag: "",
      heal_hp: 2,
      restore_energy: 0,
      temp_shield: 0,
      armor_reduction: 0,
      skill_bonuses: {},
      mod_key: "",
      document_id: null,
      fungal: false,
      tainted: false,
      analysis: 2,
      quantity: 1,
      ...over,
    }) as unknown as BackpackItem;
  const grower = (over = {}) => hero({ fungus_perks: ["mantimentos"], ...over });
  it("pede a melhoria e um consumível comum", () => {
    expect(canCultivate(food(), grower())).toBe(true);
    expect(canCultivate(food(), hero())).toBe(false);
    expect(canCultivate(food(), grower({ fungus: "none" }))).toBe(false);
    expect(canCultivate(food({ fungal: true }), grower())).toBe(false);
    expect(canCultivate(food({ category: "object" }), grower())).toBe(false);
    expect(canCultivate(food({ heal_hp: 0, name: "Caderno" }), grower())).toBe(false);
  });
  it("só depois de analisado, limpo e com energia", () => {
    expect(cultivateBlock(food(), grower())).toBeNull();
    expect(cultivateBlock(food({ analysis: 0 }), grower())).toMatch(/análise/);
    // Inconclusivo não pode entregar que está contaminado.
    expect(cultivateBlock(food({ analysis: 1, tainted: true }), grower())).toBe(
      cultivateBlock(food({ analysis: 1 }), grower()),
    );
    expect(cultivateBlock(food({ tainted: true }), grower())).toMatch(/Contaminado/);
    expect(cultivateBlock(food(), grower({ energia_atual: 0 }))).toMatch(/energia/);
  });
});
