import { describe, expect, it } from "vitest";

import { fxKindFor, readFx } from "@/lib/attack-fx";
import { blastHits, WEATHER_KEY, weatherOf } from "@/lib/scene-effects";

const who = (id: string, x: number | null, y: number | null, over: object = {}) => ({
  id,
  pos_x: x,
  pos_y: y,
  hp_current: 10,
  hp_max: 10,
  temporary_shield: 0,
  ...over,
});

describe("clima da cena", () => {
  it("lê o tempo do mapa; desconhecido vira limpo", () => {
    expect(weatherOf({}).key).toBe("limpo");
    expect(weatherOf({ [WEATHER_KEY]: "chuva" })).toMatchObject({ key: "chuva", sound: "rain" });
    expect(weatherOf({ [WEATHER_KEY]: "granizo" }).key).toBe("limpo");
  });
  it("explosão pega quem está a 1 casa, e o escudo segura primeiro", () => {
    const hits = blastHits(
      [
        who("perto", 3, 3),
        who("centro", 2, 2, { temporary_shield: 4 }),
        who("longe", 5, 2),
        who("fora do mapa", null, null),
        who("caído", 2, 3, { hp_current: 0 }),
        who("fraco", 1, 2, { hp_current: 3 }),
      ],
      { x: 2, y: 2 },
      6,
    );
    expect(hits.map((h) => [h.target.id, h.damage, h.patch])).toEqual([
      ["perto", 6, { hp_current: 4, temporary_shield: 0 }],
      ["centro", 2, { hp_current: 8, temporary_shield: 0 }],
      ["fraco", 6, { hp_current: 0, temporary_shield: 0 }],
    ]);
    expect(blastHits([who("a", 2, 2)], { x: 2, y: 2 }, 0)).toEqual([]);
    const [shell] = blastHits([who("a", 2, 2)], { x: 2, y: 2 }, 6, () => true);
    expect(shell).toMatchObject({ damage: 0, patch: { shell_used: true } });
    expect(shell!.patch).not.toHaveProperty("hp_current");
  });
  it("golpes do fungo têm efeito próprio, e o do mestre passa pela rede", () => {
    const base = {
      name: "Arma: Golpe",
      range: 1,
      damageType: "Físico" as const,
      effectCondition: "none" as const,
    };
    expect(fxKindFor({ ...base, dominates: true })).toBe("dominio");
    expect(fxKindFor({ ...base, effectCondition: "grabbed" })).toBe("raizes");
    expect(fxKindFor({ ...base, effectCondition: "blind", noDamage: true })).toBe("nuvem");
    const sent = { kind: "ruido", from: null, to: { x: 1, y: 2 }, outcome: "area", scene: true };
    expect(readFx(sent)).toMatchObject({ kind: "ruido", damage: 0, scene: true });
  });
});
