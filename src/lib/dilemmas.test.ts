import { describe, expect, it } from "vitest";

import { dilemmaProblem, isForCharacter, parseOptions, parseOutcome, parseResult, tallyVotes } from "@/lib/dilemmas";

describe("dilemas", () => {
  const free = { text: "Fugir", skill_key: null };
  const gated = { text: "Convencer", skill_key: "sugestao" };

  it("só deixa enviar quando está completo", () => {
    expect(dilemmaProblem(" ", [free, free])).toMatch(/situação/);
    expect(dilemmaProblem("x", [free])).toMatch(/2 opções/);
    expect(dilemmaProblem("x", [free, { ...free, text: " " }])).toMatch(/sem texto/);
    expect(dilemmaProblem("x", [gated, gated])).toMatch(/livre de perícia/);
    expect(dilemmaProblem("x", [free, gated])).toBeNull();
  });

  it("conta votos e reconhece empate", () => {
    const v = (option_id: string) => ({ option_id });
    expect(tallyVotes([])).toEqual({ counts: {}, leaders: [] });
    expect(tallyVotes([v("a"), v("b"), v("a")]).leaders).toEqual(["a"]);
    expect(tallyVotes([v("a"), v("b")]).leaders).toEqual(["a", "b"]);
  });

  it("aguenta dados estragados", () => {
    expect(parseOptions([null, { text: "sem id" }, { id: "a", skill_min: "7" }])).toEqual([
      { id: "a", text: "", skill_key: null, skill_min: 7 },
    ]);
    expect(parseOutcome({ a: { money: -5, mark: "sim" } }, "a")).toMatchObject({ money: 0, mark: false });
    expect(parseOutcome(null, "a").price).toBe("");
    expect(parseResult(null)).toBeNull();
    expect(parseResult({ text: "x" })?.sides).toEqual({});
    expect(parseResult({ sides: { a: "sov", b: "lixo" } })?.sides).toEqual({ a: "sov" });
    expect(parseOutcome({ a: { side: "lixo" } }, "a").side).toBe("");
  });

  it("dilema individual não aparece para os outros", () => {
    expect(isForCharacter({ character_id: null }, "c1")).toBe(true);
    expect(isForCharacter({ character_id: "c1" }, "c1")).toBe(true);
    expect(isForCharacter({ character_id: "c1" }, "c2")).toBe(false);
  });
});
