import { supabase } from "@/integrations/supabase/client";
import { canMoveTo, walkReach, type Terrain } from "@/lib/combat";
import { passesPassive } from "@/lib/passives";
import type { MapClueFind } from "@/lib/rpg-queries";
import { ALL_SKILLS, resolveRoll, type RollResult } from "@/lib/skills";

// Pontos de investigação: o mestre marca uma casa e escreve o que cada perícia revela ali.

export type ClueReading = {
  id: string;
  skill: string;
  difficulty: number;
  /** Quem tem valor passivo suficiente percebe sozinho, sem rolar. */
  passive: boolean;
  text: string;
};

export type CluePoint = {
  id: string;
  title: string;
  /** O que qualquer um vê, sem teste. */
  about: string;
  /** Os jogadores veem o ponto no mapa? Escondido, só aparece para quem descobrir algo. */
  visible: boolean;
  /** De quantas casas dá para perceber. */
  range: number;
  readings: ClueReading[];
};

export type CluePoints = Record<string, CluePoint>;

export const newReading = (): ClueReading => ({
  id: crypto.randomUUID(),
  skill: "percepcao",
  difficulty: 10,
  passive: true,
  text: "",
});

export const newCluePoint = (): CluePoint => ({
  id: crypto.randomUUID(),
  title: "",
  about: "",
  visible: true,
  range: 1,
  readings: [newReading()],
});

/** Lê os pontos salvos, ignorando o que estiver estragado. */
export function parseCluePoints(raw: unknown): CluePoints {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: CluePoints = {};
  for (const [cell, value] of Object.entries(raw as Record<string, unknown>)) {
    const p = value as Partial<CluePoint> | null;
    if (!/^\d+,\d+$/.test(cell) || !p || typeof p.id !== "string" || !Array.isArray(p.readings))
      continue;
    out[cell] = {
      id: p.id,
      title: String(p.title ?? ""),
      about: String(p.about ?? ""),
      visible: p.visible !== false,
      range: Math.max(1, Number(p.range) || 1),
      readings: p.readings.filter(
        (r) =>
          !!r &&
          typeof r.id === "string" &&
          typeof r.text === "string" &&
          typeof r.difficulty === "number" &&
          ALL_SKILLS.some((s) => s.key === r.skill),
      ),
    };
  }
  return out;
}

export const clueId = (point: CluePoint, reading: ClueReading) => `${point.id}:${reading.id}`;

export const findOf = (
  finds: MapClueFind[],
  characterId: string | null | undefined,
  point: CluePoint,
  reading: ClueReading,
) => finds.find((f) => f.character_id === characterId && f.clue_id === clueId(point, reading));

/** O jogador vê o ponto se o mestre deixou à mostra ou se já descobriu algo nele. */
export const clueShown = (
  point: CluePoint,
  finds: MapClueFind[],
  characterId: string | null | undefined,
) => point.visible || point.readings.some((r) => findOf(finds, characterId, point, r)?.found);

/**
 * Está perto o bastante, sem parede no meio? O próprio ponto pode ficar numa parede ou porta:
 * aí basta chegar numa casa vizinha.
 */
export function canReachClue(
  from: { x: number; y: number },
  cell: { x: number; y: number },
  range: number,
  cols: number,
  rows: number,
  terrain: Terrain,
) {
  if (Math.max(Math.abs(from.x - cell.x), Math.abs(from.y - cell.y)) > range) return false;
  const reach = walkReach(from, cols, rows, terrain, range);
  if (canMoveTo(cell.x, cell.y, cols, rows, terrain, new Set())) return reach.has(`${cell.x},${cell.y}`);
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++) {
      const steps = reach.get(`${cell.x + dx},${cell.y + dy}`);
      if (steps !== undefined && steps <= range - 1) return true;
    }
  return false;
}

/** Informações que o personagem percebe sozinho agora. */
export function passiveNotices(
  point: CluePoint,
  characterId: string,
  finds: MapClueFind[],
  skillValue: (skill: string) => number,
) {
  return point.readings.filter(
    (r) =>
      r.passive &&
      r.text.trim() &&
      !findOf(finds, characterId, point, r)?.found &&
      passesPassive(skillValue(r.skill), r.difficulty),
  );
}

/** Chance (0 a 100) de passar rolando 2d6 + valor. */
export function successChance(modifier: number, difficulty: number) {
  let ok = 0;
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++)
      if (resolveRoll([a, b], modifier, difficulty).outcome.includes("success")) ok++;
  return Math.round((ok / 36) * 100);
}

export const rollFinds = (roll: RollResult, difficulty: number) =>
  resolveRoll(roll.dice, roll.modifier, difficulty).outcome.includes("success");

const skillName = (key: string) => ALL_SKILLS.find((s) => s.key === key)?.name ?? key;

/**
 * Guarda a descoberta e, se achou algo, entrega o texto como pensamento da perícia.
 * Devolve false quando outro aparelho já tinha registrado (ninguém recebe duas vezes).
 */
export async function recordFind(
  point: CluePoint,
  reading: ClueReading,
  characterId: string,
  found: boolean,
  earlier?: MapClueFind,
) {
  if (earlier) {
    // Já tinha falhado rolando e agora percebe sozinho (ex.: evoluiu a perícia).
    if (!found) return false;
    const { data, error } = await supabase
      .from("map_clue_finds")
      .update({ found: true })
      .eq("id", earlier.id)
      .eq("found", false)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) return false;
  } else {
    const { error } = await supabase
      .from("map_clue_finds")
      .insert({ clue_id: clueId(point, reading), character_id: characterId, found });
    if (error?.code === "23505") return false;
    if (error) throw new Error(error.message);
  }
  if (found) {
    const { error } = await supabase.from("sanity_whispers").insert({
      character_id: characterId,
      message: reading.text.trim(),
      skill_key: reading.skill,
      skill_name: skillName(reading.skill),
    });
    // A informação continua disponível ao tocar no ponto.
    if (error) console.error("O aviso da pista não foi entregue.", error);
  }
  return true;
}

export async function clearFinds(point: CluePoint, readings = point.readings) {
  if (!readings.length) return;
  const { error } = await supabase
    .from("map_clue_finds")
    .delete()
    .in("clue_id", readings.map((r) => clueId(point, r)));
  if (error) throw new Error(error.message);
}
