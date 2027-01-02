import { describe, expect, it } from "vitest";

import { isFull, parseClock, stepClock } from "@/lib/danger-clock";
import { bestSkill, instinctName, instinctSkillName, isInstinct } from "@/lib/instinct";
import { parseScene } from "@/lib/scenes";
import { ALL_SKILLS } from "@/lib/skills";

describe("relógio de perigo", () => {
  it("recusa o que não é relógio", () => {
    expect(parseClock(null)).toBeNull();
    expect(parseClock({ name: "Cerco", size: 5 })).toBeNull();
    expect(parseClock({ name: "", size: 4 })).toBeNull();
  });
  it("avança e volta sem passar dos limites", () => {
    let clock = parseClock({ name: "Cerco", size: 4, filled: 99 })!;
    expect(clock.filled).toBe(4);
    expect(clock.visible).toBe(false);
    expect(isFull(clock)).toBe(true);
    expect(stepClock(clock, 1).filled).toBe(4);
    for (let i = 0; i < 6; i++) clock = stepClock(clock, -1);
    expect(clock.filled).toBe(0);
    expect(isFull(clock)).toBe(false);
  });
});

describe("instinto", () => {
  it("marca e desmarca o nome da perícia", () => {
    expect(isInstinct(instinctName("Percepção"))).toBe(true);
    expect(isInstinct("Percepção")).toBe(false);
    expect(isInstinct(null)).toBe(false);
    expect(instinctSkillName(instinctName("Percepção"))).toBe("Percepção");
    expect(instinctSkillName("Lógica")).toBe("Lógica");
  });
  it("escolhe a perícia mais alta", () => {
    const target = ALL_SKILLS[5]!.key;
    expect(bestSkill((key) => (key === target ? 9 : 1))).toBe(target);
    expect(bestSkill(() => 2)).toBe(ALL_SKILLS[0]!.key);
  });
});

describe("mensagem da cena", () => {
  it("cena antiga vem sem mensagem", () => {
    expect(parseScene({ read: "x" })).toMatchObject({ phone_from: "", phone_text: "" });
    expect(parseScene({ phone_from: "Asep", phone_text: "Vem." })).toMatchObject({
      phone_from: "Asep",
      phone_text: "Vem.",
    });
  });
});
