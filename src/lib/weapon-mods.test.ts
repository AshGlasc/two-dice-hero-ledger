import { describe, expect, it } from "vitest";

import { attackOptionsForCharacter, infectedPenalty } from "./combat";
import { attackToWeaponPayload, equippedWeaponToAttack } from "./custom-attacks";
import { damageText, parseDamage } from "./damage";
import { applyManeuver } from "./maneuvers";
import { attackBudget } from "./progression";
import type { CombatGroupData, Weapon } from "./rpg-queries";
import {
  canDeliver,
  fungusUnlocked,
  installBlock,
  keepsGrip,
  modByKey,
  modEffects,
  moddedWeapon,
  WEAPON_MODS,
  type ModKey,
} from "./weapon-mods";

const weapon = (patch: Partial<Weapon>): Weapon => ({
  id: "w",
  character_id: "c",
  name: "Arma",
  weapon_type: "Arma",
  damage: "1d6+1",
  ammo: "",
  notes: "",
  skill_key: "ferramenta_fisica",
  range: 1,
  uses_max: 0,
  uses_current: 0,
  hand_slot: "right",
  image_url: "",
  traits: ["corpo"],
  mods: [],
  created_at: "",
  ...patch,
});
const blade = (mods: ModKey[] = []) => weapon({ mods });
const gun = (mods: ModKey[] = []) =>
  weapon({ damage: "2d6", range: 4, uses_max: 9, uses_current: 9, traits: ["fogo"], mods });
const block = (w: Weapon, key: ModKey) => installBlock(w, modByKey(key)!);
const optionsOf = (weapons: Weapon[]) =>
  attackOptionsForCharacter(
    {
      characters: [
        {
          id: "c",
          level: 1,
          intelecto: 3,
          psique: 3,
          fisico: 3,
          motor: 3,
          energia_atual: 5,
          sanity_max: 6,
          sanity_current: 6,
          hunger_state: "satisfeito",
          thirst_state: "satisfeito",
        },
      ],
      skills: [],
      backpack: [],
      body: [],
      weapons,
    } as unknown as CombatGroupData,
    "c",
  );
const optionOf = (w: Weapon) => optionsOf([w]).find((o) => o.id === w.id)!;

describe("dano escrito", () => {
  it("vai e volta sem mudar", () => {
    for (const text of ["1d6", "2d6+3", "1d8-1", "4"])
      expect(damageText(parseDamage(text))).toBe(text);
  });
});

describe("instalar", () => {
  it("cada peça só entra na arma certa", () => {
    expect(block(blade(), "fio")).toBeNull();
    expect(block(gun(), "fio")).toContain("corpo a corpo");
    for (const key of ["balistica", "mira", "supressor", "pente"] as const) {
      expect(block(gun(), key)).toBeNull();
      expect(block(blade(), key)).not.toBeNull();
    }
    for (const key of ["neural", "micelio", "esporos", "raiz"] as const)
      expect(block(blade(), key)).toBeNull();
  });
  it("arma já silenciosa ou sem munição recusa a peça inútil", () => {
    expect(block(weapon({ range: 4, traits: ["fogo", "silenciosa"] }), "supressor")).not.toBeNull();
    expect(block(weapon({ range: 4, traits: ["fogo"], uses_max: 0 }), "pente")).not.toBeNull();
  });
  it("no máximo duas, sem repetir e só uma viva", () => {
    expect(block(blade(["fio"]), "fio")).toContain("já tem");
    expect(block(blade(["fio", "neural"]), "micelio")).toContain("2 melhorias");
    expect(block(blade(["micelio"]), "raiz")).toContain("viva");
    expect(block(blade(["micelio"]), "fio")).toBeNull();
  });
});

describe("efeito no ataque", () => {
  it("arma sem melhorias não muda", () => {
    const w = gun();
    expect(moddedWeapon(w)).toBe(w);
    const { mods: _, ...old } = w;
    expect(modEffects(old).names).toEqual([]);
  });
  it("corpo a corpo: acerto e dano", () => {
    const plain = optionOf(blade());
    const better = optionOf(blade(["neural", "fio"]));
    expect(better.hitBonus).toBe(plain.hitBonus + 1);
    expect(better.damage.bonus).toBe(plain.damage.bonus + 1);
    expect(optionOf(blade(["micelio"])).damage.bonus).toBe(plain.damage.bonus + 2);
  });
  it("arma de fogo: crítico, alcance, munição e silêncio", () => {
    expect(optionOf(gun(["balistica"]))).toMatchObject({ critFrom: 11, critBonus: 3 });
    expect(optionOf(gun(["mira", "pente"]))).toMatchObject({
      range: 7,
      usesMax: 14,
      usesCurrent: 9,
    });
    expect(optionOf(gun(["supressor"])).traits).toContain("silenciosa");
    expect(optionOf(gun()).critFrom).toBeUndefined();
  });
  it("a mira não muda o tipo de uma arma sem características salvas", () => {
    const w = weapon({ name: "Pistola", traits: [], range: 4, uses_max: 6, mods: ["mira"] });
    expect(optionOf(w).traits).toContain("fogo");
  });
  it("peça que deixou de combinar não faz nada", () => {
    expect(optionOf(blade(["mira"])).range).toBe(1);
  });
  it("esporos somam ao efeito do golpe, não trocam", () => {
    const o = applyManeuver(
      optionOf(weapon({ traits: ["corpo", "lamina"], mods: ["esporos"] })),
      "corte",
    );
    expect(o).toMatchObject({ infects: true, living: true, effectCondition: "bleeding" });
  });
  it("peça comum não deixa a arma viva", () => {
    expect(optionOf(blade(["fio"])).living).toBeUndefined();
    expect(optionOf(blade(["raiz"])).living).toBe(true);
  });
  it("só a Raiz Viva segura a arma na mão", () => {
    expect(keepsGrip(blade(["raiz"]))).toBe(true);
    expect(keepsGrip(blade(["micelio"]))).toBe(false);
  });
  it("a ficha mostra os números já melhorados", () => {
    expect(equippedWeaponToAttack(gun(["mira", "micelio"]))).toMatchObject({
      range: 7,
      damageFormula: "2d6+2",
    });
  });
});

describe("ataque especial ligado a uma arma", () => {
  const special = (link: string, range = 4) =>
    weapon({
      id: "s",
      hand_slot: "right",
      mods: [],
      ...attackToWeaponPayload({
        name: "Tiro duplo",
        skillKey: "ferramenta_fisica",
        turnsCost: 1,
        diceCount: 2,
        status: "approved",
        damageFormula: "1d6",
        range,
        linkedWeaponId: link,
      }),
    });
  const find = (weapons: Weapon[]) => optionsOf(weapons).find((o) => o.id === "s");

  it("aproveita as melhorias e gasta a munição da arma", () => {
    expect(find([gun(["mira", "balistica"]), special("w")])).toMatchObject({
      range: 7,
      critFrom: 11,
      critBonus: 3,
      weaponId: "w",
      usesCurrent: 9,
      usesMax: 9,
    });
    expect(find([gun(["mira"]), special("w", 1)])!.range).toBe(1);
  });
  it("some do menu sem a arma na mão", () => {
    expect(find([{ ...gun(), hand_slot: "ground" }, special("w")])).toBeUndefined();
    expect(find([{ ...gun(), character_id: "outro" }, special("w")])).toBeUndefined();
    expect(find([special("w")])).toBeUndefined();
  });
  it("sem ligação continua como antes, e ligado ganha 1 ponto", () => {
    expect(find([special("")])).toMatchObject({ range: 4 });
    expect(find([special("")])!.weaponId).toBeUndefined();
    expect(attackBudget(1, 1, true)).toBe(attackBudget(1, 1) + 1);
  });
});

describe("fungo", () => {
  it("começa trancado e só tranca as peças vivas", () => {
    expect(fungusUnlocked(undefined)).toBe(false);
    expect(fungusUnlocked({ id: 1 })).toBe(false);
    expect(fungusUnlocked({ fungus_unlocked: true })).toBe(true);
    for (const m of WEAPON_MODS) {
      expect(canDeliver({ mod_key: m.key }, false)).toBe(!m.fungal);
      expect(canDeliver({ mod_key: m.key }, true)).toBe(true);
    }
    expect(canDeliver({ mod_key: "" }, false)).toBe(true);
    expect(canDeliver({}, false)).toBe(true);
  });
  it("Infectado tira 2 do mental", () => {
    expect(infectedPenalty(["Infectado", "Caído"])).toBe(2);
    expect(infectedPenalty(["Caído"])).toBe(0);
  });
});

it("arma no chão não aceita peça", () => {
  expect(block(weapon({ hand_slot: "ground" }), "neural")).toBe("está no chão");
});
