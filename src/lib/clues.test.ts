import { describe, expect, it } from "vitest";

import {
  canReachClue,
  clueId,
  clueResult,
  clueShown,
  hasExtra,
  hasPushed,
  isMainFind,
  newCluePoint,
  parseCluePoints,
  passiveNotices,
  rollFinds,
  successChance,
} from "@/lib/clues";
import { walkReach, type Terrain } from "@/lib/combat";
import { actionName, pieceOf } from "@/lib/map-pieces";
import type { MapClueFind } from "@/lib/rpg-queries";
import { resolveRoll } from "@/lib/skills";

const point = (over = {}) => {
  const p = newCluePoint();
  p.readings[0]!.text = "Há sangue seco sob o tapete.";
  return { ...p, ...over };
};
const find = (p: ReturnType<typeof point>, found: boolean, who = "c1"): MapClueFind => ({
  id: "f",
  clue_id: clueId(p, p.readings[0]!),
  character_id: who,
  found,
  created_at: "",
});

describe("pontos de investigação", () => {
  it("lê o que foi salvo e ignora entradas estragadas", () => {
    const p = point();
    expect(parseCluePoints({ "2,3": p, "@x": p, "1,1": null, "4,4": { id: 3 } })).toEqual({ "2,3": p });
    expect(parseCluePoints([])).toEqual({});
    expect(parseCluePoints(null)).toEqual({});
  });

  it("percebe sozinho quando 6 + perícia alcança a dificuldade, uma vez só", () => {
    const p = point();
    expect(passiveNotices(p, "c1", [], () => 4)).toHaveLength(1);
    expect(passiveNotices(p, "c1", [], () => 3)).toHaveLength(0);
    expect(passiveNotices(p, "c1", [find(p, true)], () => 9)).toHaveLength(0);
    // Falhou antes, mas evoluiu: agora percebe.
    expect(passiveNotices(p, "c1", [find(p, false)], () => 9)).toHaveLength(1);
    p.readings[0]!.passive = false;
    expect(passiveNotices(p, "c1", [], () => 9)).toHaveLength(0);
  });

  it("ponto escondido só aparece para quem descobriu", () => {
    const p = point({ visible: false });
    expect(clueShown(p, [], "c1")).toBe(false);
    expect(clueShown(p, [find(p, false)], "c1")).toBe(false);
    expect(clueShown(p, [find(p, true)], "c1")).toBe(true);
    expect(clueShown(p, [find(p, true)], "c2")).toBe(false);
    expect(clueShown(point(), [], null)).toBe(true);
  });

  it("não atravessa parede, mas deixa examinar a própria parede", () => {
    const wall: Terrain = { "2,0": "wall", "2,1": "wall", "2,2": "wall" };
    const reach = (x: number, cx: number, range: number) =>
      canReachClue({ x, y: 1 }, { x: cx, y: 1 }, range, 5, 3, wall);
    expect(reach(1, 3, 3)).toBe(false);
    expect(reach(1, 2, 1)).toBe(true);
    expect(reach(0, 2, 1)).toBe(false);
    expect(reach(0, 2, 2)).toBe(true);
    expect(reach(0, 0, 1)).toBe(true);
    expect(reach(0, 1, 1)).toBe(true);
  });

  it("chance e resultado seguem a regra dos dados", () => {
    expect(successChance(0, 7)).toBe(58);
    expect(successChance(0, 30)).toBe(3);
    expect(successChance(30, 6)).toBe(97);
    expect(rollFinds(resolveRoll([1, 1], 20, null), 6)).toBe(false);
    expect(rollFinds(resolveRoll([6, 6], 0, null), 18)).toBe(true);
    expect(rollFinds(resolveRoll([3, 4], 3, null), 10)).toBe(true);
  });
});

describe("pista importante", () => {
  const roll = (a: number, b: number) => resolveRoll([a, b], 0, null);
  it("aparece mesmo na falha, com preço; as outras continuam podendo falhar", () => {
    const r = point().readings[0]!;
    expect(clueResult(r, roll(1, 2))).toEqual({ passed: false, found: false, noticed: false });
    const key = { ...r, key: true };
    expect(clueResult(key, roll(1, 2))).toEqual({ passed: false, found: true, noticed: true });
    expect(clueResult(key, roll(6, 6))).toEqual({ passed: true, found: true, noticed: false });
  });

  it("detalhe a mais e segunda tentativa não contam como descoberta", () => {
    const p = point({ visible: false });
    const r = p.readings[0]!;
    const mark = (m: string) => ({ ...find(p, true), clue_id: `${clueId(p, r)}:${m}` });
    expect(isMainFind(find(p, true))).toBe(true);
    expect(isMainFind(mark("extra"))).toBe(false);
    expect(hasExtra([mark("extra")], "c1", p, r)).toBe(true);
    expect(hasExtra([mark("extra")], "c2", p, r)).toBe(false);
    expect(hasPushed([mark("push")], "c1", p, r)).toBe(true);
    expect(clueShown(p, [mark("push")], "c1")).toBe(false);
  });
});

describe("andar e mexer", () => {
  it("mostra só as casas dentro do limite", () => {
    const reach = walkReach({ x: 0, y: 0 }, 5, 1, {}, 2);
    expect([...reach]).toEqual([["0,0", 0], ["1,0", 1], ["2,0", 2]]);
  });

  it("dá nome certo às ações e nunca fica sem nome", () => {
    const name = (id: string) => actionName(pieceOf(id)!);
    expect(name("porta")).toBe("Abrir porta");
    expect(name("porta_aberta")).toBe("Fechar porta");
    expect(name("luminaria")).toBe("Apagar luminária");
    expect(name("luminaria_apagada")).toBe("Acender luminária");
    expect(name("tv")).toBe("Ligar televisão");
    expect(name("tv_ligada")).toBe("Desligar televisão");
    expect(name("camera_desligada")).toBe("Ligar câmera de segurança");
    expect(name("fogao")).toBe("Acender fogão");
    expect(name("fogao_aceso")).toBe("Apagar fogão");
    expect(name("fita")).toBe("Cortar fita da polícia");
  });
});
