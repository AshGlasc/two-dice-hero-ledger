import { describe, expect, it } from "vitest";

import { canPush, eyeAfter, eyeIdea, eyeOf, eyeText, EYE_MAX } from "@/lib/eye";

describe("Olho da Matriz", () => {
  it("fica fora do jogo enquanto o banco não tem o relógio", () => {
    expect(eyeOf(null)).toBeNull();
    expect(eyeOf({})).toBeNull();
    expect(eyeOf({ eye_level: 0 })).toBe(0);
    expect(eyeOf({ eye_level: 99 })).toBe(EYE_MAX);
  });

  it("não passa das pontas", () => {
    expect(eyeAfter(5, 1)).toBe(6);
    expect(eyeAfter(6, 1)).toBe(6);
    expect(eyeAfter(0, -1)).toBe(0);
  });

  it("tem texto em todos os passos e ideia a partir do primeiro", () => {
    for (let i = 0; i <= EYE_MAX; i++) expect(eyeText(i)).not.toBe("");
    for (let i = 1; i <= EYE_MAX; i++) expect(eyeIdea(i)).not.toBe("");
  });

  it("só deixa forçar a barra quando há o que arriscar", () => {
    expect(canPush(null)).toBe(false);
    expect(canPush(0)).toBe(true);
    expect(canPush(5)).toBe(true);
    expect(canPush(EYE_MAX)).toBe(false);
  });
});
