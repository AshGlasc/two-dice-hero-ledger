// XP no banco (migração 0053). Sem ela, `available` é false e nada sobre XP aparece.

import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { XP_RULES, type XpPart } from "@/lib/xp";

const missing = (code: string | undefined) => code === "PGRST205" || code === "42P01";

/** Cenas já encerradas, a mais nova primeiro. */
export const sceneClosesQuery = queryOptions({
  queryKey: ["xp", "closes"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("scene_closes")
      .select("*")
      .order("id", { ascending: false })
      .limit(50);
    if (missing(error?.code)) return { available: false as const, closes: [] };
    if (error) throw error;
    return { available: true as const, closes: data };
  },
});

/** O que rendeu XP e ainda não foi contado. */
export const openXpQuery = queryOptions({
  queryKey: ["xp", "open"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("xp_events")
      .select("*")
      .is("closed_scene", null)
      .order("created_at");
    if (missing(error?.code)) return [];
    if (error) throw error;
    return data;
  },
});

export async function closeScene(
  scene: number,
  events: string[],
  rows: { character_id: string; xp: number; parts: XpPart[] }[],
) {
  const { error } = await supabase.rpc("close_scene", {
    _scene: scene,
    _events: events,
    _rows: rows,
    _level_base: XP_RULES.levelBase,
    _level_step: XP_RULES.levelStep,
    _points: XP_RULES.pointsPerLevel,
  });
  if (!error) return;
  // 23505: outra tela gravou o mesmo número de cena ao mesmo tempo.
  if (error.code === "23505" || error.message.includes("já encerrada"))
    throw new Error("Cena já encerrada em outra tela. Nada foi somado de novo.");
  throw new Error(error.message);
}

/** Anota uma ação marcante para o resumo da cena. Nunca atrapalha a jogada. */
export function noteSceneAction(characterId: string, ref: string, label: string) {
  void supabase
    .rpc("note_scene_action", { _character: characterId, _ref: ref, _label: label })
    .then(({ error }) => {
      // Sem a migração 0053 a função não existe.
      if (error && error.code !== "PGRST202") console.error("Ação marcante não anotada.", error);
    });
}
