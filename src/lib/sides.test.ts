import { describe, expect, it } from "vitest";

import {
  groupSides,
  leadingSide,
  openSide,
  regard,
  regardFor,
  sidesOf,
  sideText,
} from "@/lib/sides";

describe("lados", () => {
  it("o lado é o de mais escolhas; empate divide", () => {
    expect(leadingSide(sidesOf({ sides: { sov: 2, ianque: 1 } }))).toBe("sov");
    expect(sideText(sidesOf({ sides: { sov: 1, ianque: 1 } }))).toBe("Dividido");
    expect(sideText(sidesOf(null))).toBe("Sem lado");
    expect(sidesOf({ sides: { sov: "x", ianque: -3, neutro: 1.9 } })).toEqual({
      sov: 0,
      ianque: 0,
      neutro: 1,
    });
  });
  it("a mesa só vê o lado aparente", () => {
    expect(openSide({ side: "ianque", side_open: true })).toBe("ianque");
    expect(openSide({ side: "ianque", side_open: false })).toBe("");
    // Antes da migração 0041 a coluna não existe.
    expect(openSide({ side: "ianque" })).toBe("");
    expect(openSide({ side: "", side_open: true })).toBe("");
    expect(openSide(undefined)).toBe("");
  });
  it("o grupo soma todos", () => {
    expect(groupSides([{ sides: { sov: 1 } }, { sides: { sov: 1, neutro: 3 } }, {}])).toEqual({
      sov: 2,
      ianque: 0,
      neutro: 3,
    });
  });
  it("só soviético e ianque se detestam", () => {
    expect(regard("sov", "sov")).toBe(1);
    expect(regard("sov", "ianque")).toBe(-1);
    expect(regard("neutro", "sov")).toBe(0);
    expect(regard("", "sov")).toBe(0);
    expect(regard(undefined, "")).toBe(0);
  });
  it("quem não tem lado responde pelo do grupo", () => {
    const party = [{ sides: { ianque: 3 } }, { sides: {} }, { sides: { sov: 1 } }];
    expect(regardFor("ianque", party[1], party)).toEqual({ feels: 1, whose: "do grupo" });
    expect(regardFor("ianque", party[2], party)).toEqual({ feels: -1, whose: "de quem fala" });
  });
});
