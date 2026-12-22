import { describe, expect, it } from "vitest";
import { fxKindFor, readFx } from "./attack-fx";

const kind = (name: string, more = {}) => fxKindFor({ name, range: 1, ...more });

describe("efeito de cada ataque", () => {
  it.each([
    ["Facão enferrujado", "corte"], ["Pistola 9mm", "tiro"], ["Coquetel Molotov", "fogo"],
    ["Granada de mão", "explosao"], ["Taser", "choque"], ["Soco", "soco"], ["Taco de beisebol", "contusao"],
    ["Mordida", "mordida"], ["Escopeta", "escopeta"], ["Fuzil AK", "rajada"], ["Gás tóxico", "veneno"],
  ])("%s → %s", (name, expected) => expect(kind(name)).toBe(expected));
  it("sem pista no nome, usa o tipo e o alcance", () => {
    expect(kind("Coisa", { range: 6 })).toBe("tiro");
    expect(kind("Coisa")).toBe("contusao");
    expect(kind("Grito", { damageType: "Mental" })).toBe("mental");
    expect(kind("Coisa", { reach: "area" })).toBe("explosao");
  });
  it("palavra dentro de outra não engana", () => {
    expect(kind("Bengasi")).toBe("contusao");
    expect(kind("Barco inflável")).toBe("contusao");
  });
  it("descarta mensagem malformada da rede", () => {
    expect(readFx({ kind: "tiro", to: { x: "a", y: 1 }, outcome: "hit" })).toBeNull();
    expect(readFx(null)).toBeNull();
    expect(readFx({ kind: "tiro", to: { x: 1, y: 1 }, outcome: "hit", damage: 3 })?.from).toBeNull();
  });
});

describe("nomes que enganavam o efeito", () => {
  const kind = (name: string) =>
    fxKindFor({ name, range: 1, damageType: "Físico", effectCondition: "none", reach: "corpo-a-corpo" });
  it.each([["Arma de fogo", "tiro"], ["Machado de incêndio", "corte"], ["Garrafa quebrada", "contusao"], ["Garras", "corte"], ["Bomba incendiária", "fogo"]])("%s", (name, expected) => {
    expect(kind(name)).toBe(expected);
  });
});
