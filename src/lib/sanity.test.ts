import { describe, expect, it } from "vitest";

import { skillValueFor } from "./combat";
import {
  isMindBreak,
  lowSanityPenalty,
  needsScar,
  sanityAfter,
  sanityOf,
  scarBonus,
  scarChoices,
  SCARS,
} from "./sanity";
import { ALL_SKILLS } from "./skills";

const mind = (sanity_current: number, scars: string[] = []) => ({
  id: "c1",
  sanity_current,
  sanity_max: 6,
  scars,
});

describe("sanidade", () => {
  it("ficha antiga ou sem o campo conta como cheia", () => {
    expect(sanityOf({ sanity_current: 2, sanity_max: 10 })).toBe(6);
    expect(sanityOf({})).toBe(6);
    expect(sanityOf(mind(9))).toBe(6);
    expect(sanityOf(mind(-1))).toBe(0);
  });
  it("só pesa a partir de 2", () => {
    expect([3, 2, 0].map((n) => lowSanityPenalty(mind(n)))).toEqual([0, 1, 1]);
  });
  it("fica entre 0 e 6 e só sai do zero com a cicatriz", () => {
    expect(sanityAfter(mind(6), 1)).toBe(6);
    expect(sanityAfter(mind(1), -1)).toBe(0);
    expect(sanityAfter(mind(0), 1)).toBe(0);
    expect(sanityAfter({ sanity_current: 0, sanity_max: 6 }, 1)).toBe(1);
    expect(needsScar(mind(0))).toBe(true);
    expect(needsScar({ sanity_current: 0, sanity_max: 6 })).toBe(false);
  });
  it("oferece três cicatrizes novas, sempre as mesmas", () => {
    const first = scarChoices(mind(0));
    expect(first).toHaveLength(3);
    expect(scarChoices(mind(0))).toEqual(first);
    const after = scarChoices(mind(0, [first[0]!.key]));
    expect(after.map((s) => s.key)).not.toContain(first[0]!.key);
    expect(
      scarChoices(
        mind(
          0,
          SCARS.map((s) => s.key),
        ),
      ),
    ).toEqual([]);
  });
  it("toda cicatriz usa perícias que existem", () => {
    const keys = ALL_SKILLS.map((s) => s.key as string);
    for (const s of SCARS)
      expect([keys.includes(s.up), keys.includes(s.down)]).toEqual([true, true]);
  });
  it("duplo 1 só abala em Psique", () => {
    expect(isMindBreak({ dice: [1, 1] }, "empatia")).toBe(true);
    expect(isMindBreak({ dice: [1, 1] }, "logica")).toBe(false);
    expect(isMindBreak({ dice: [1, 2] }, "empatia")).toBe(false);
    expect(isMindBreak({ dice: [1, 1] }, undefined)).toBe(false);
  });
  it("entra no valor das perícias", () => {
    const character = {
      ...mind(2, ["paranoia"]),
      intelecto: 3,
      psique: 3,
      fisico: 3,
      motor: 3,
      energia_atual: 5,
    };
    const group = { characters: [character], skills: [], backpack: [], body: [] } as never;
    expect(scarBonus(character, "percepcao")).toBe(1);
    expect(skillValueFor(group, "c1", "percepcao")).toBe(4);
    expect(skillValueFor(group, "c1", "sugestao")).toBe(1);
    expect(skillValueFor(group, "c1", "vontade")).toBe(2);
    expect(skillValueFor(group, "c1", "logica")).toBe(3);
  });
});
