import { describe, expect, it } from "vitest";

import { defaultAttack, isUsable, onlyHelpsInScene, usableText } from "./act";
import type { AttackOption } from "./combat";

const option = (id: string, kind: AttackOption["kind"], range: number, extra = {}) =>
  ({
    id,
    name: id,
    kind,
    range,
    hitBonus: 0,
    hitDice: 2,
    damage: { count: 1, sides: 6, bonus: 0 },
    ...extra,
  }) as AttackOption;

describe("defaultAttack", () => {
  const punch = option("soco", "basic", 1);
  const kris = option("kris", "weapon", 1);
  const gun = option("pistola", "weapon", 6, { usesMax: 9, usesCurrent: 9 });

  it("prefere a primeira arma que alcança alguém", () => {
    expect(defaultAttack([punch, kris, gun], [{ distance: 1 }])?.id).toBe("kris");
    expect(defaultAttack([punch, kris, gun], [{ distance: 4 }])?.id).toBe("pistola");
  });
  it("não escolhe arma sem munição", () => {
    const empty = { ...gun, usesCurrent: 0 };
    expect(defaultAttack([punch, empty], [{ distance: 1 }])?.id).toBe("soco");
  });
  it("sem ninguém ao alcance ainda mostra uma arma", () => {
    expect(defaultAttack([punch, kris], [{ distance: 9 }])?.id).toBe("kris");
    expect(defaultAttack([], [])).toBeUndefined();
  });
});

describe("itens usáveis", () => {
  const item = { name: "Isqueiro", quantity: 1 };
  it("reconhece comida e água pela marca ou pelo nome", () => {
    expect(isUsable(item)).toBe(false);
    expect(usableText({ ...item, name: "Garrafa de água" })).toBe("Mata a sede");
    expect(usableText({ ...item, survival_tag: "Ração", restore_energy: 2 })).toBe(
      "+2 energia · Mata a fome",
    );
  });
  it("não confunde pedaço de palavra com comida", () => {
    const soro = { ...item, name: "Soro de Regeneração", heal_hp: 4 };
    expect(usableText(soro)).toBe("+4 PV e trata um ferimento");
    expect(onlyHelpsInScene(soro)).toBe(true);
  });
  it("consumível só de história pode ser usado em qualquer lugar", () => {
    const kretek = { ...item, name: "Cigarro kretek", category: "consumable" };
    expect(isUsable(kretek)).toBe(true);
    expect(onlyHelpsInScene(kretek)).toBe(false);
  });
  it("cura sozinha só serve na cena, e item acabado não aparece", () => {
    expect(onlyHelpsInScene({ ...item, heal_hp: 4 })).toBe(true);
    expect(onlyHelpsInScene({ ...item, heal_hp: 4, restore_energy: 1 })).toBe(false);
    expect(isUsable({ ...item, heal_hp: 4, quantity: 0 })).toBe(false);
  });
});
