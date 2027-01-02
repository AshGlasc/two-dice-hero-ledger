import { supabase } from "@/integrations/supabase/client";
import { fungalEffectOf } from "@/lib/infection";
import { survivalEffectOf } from "@/lib/survival";

/** Quanto é preciso saber para entender um item. Sem número, ninguém precisa rolar. */
export const LORE_LEVELS = [
  { key: "livre", name: "Todos sabem", dc: null },
  { key: "facil", name: "Fácil", dc: 6 },
  { key: "medio", name: "Médio", dc: 8 },
  { key: "dificil", name: "Difícil", dc: 10 },
] as const;
export type LoreLevel = (typeof LORE_LEVELS)[number]["key"];

export const LORE_SKILL = "enciclopedia";

export type LoreItem = {
  id: string;
  name: string;
  category: string;
  lore_level?: string | null;
  survival_tag?: string | null;
  heal_hp?: number | null;
  restore_energy?: number | null;
  temp_shield?: number | null;
  mod_key?: string | null;
  skill_bonuses?: unknown;
};

/** Sem escolha do mestre: remédio e curativo são difíceis; arma, comida e água todos sabem. */
export function automaticLevel(item: LoreItem): LoreLevel {
  if (item.category === "weapon" || item.category === "scenery") return "livre";
  const survival = survivalEffectOf(item);
  if (survival === "Ração" || survival === "Hidratação") return "livre";
  if (fungalEffectOf(item) || (item.heal_hp ?? 0) > 0) return "dificil";
  const bonuses = item.skill_bonuses;
  const special =
    (item.restore_energy ?? 0) > 0 ||
    (item.temp_shield ?? 0) > 0 ||
    !!item.mod_key ||
    (!!bonuses && typeof bonuses === "object" && Object.keys(bonuses).length > 0);
  return special ? "medio" : "facil";
}

export function loreLevel(item: LoreItem): (typeof LORE_LEVELS)[number] {
  const chosen = LORE_LEVELS.find((level) => level.key === item.lore_level);
  return chosen ?? LORE_LEVELS.find((level) => level.key === automaticLevel(item))!;
}

export type LoreState = "known" | "unknown" | "failed";

/**
 * O que o personagem sabe sobre um item do catálogo. Antes da migração 0049 (sem as colunas),
 * ou para item fora do catálogo, tudo é sabido: nada muda na mesa.
 */
export function loreState(
  character: { known_items?: unknown } | null | undefined,
  item: LoreItem | null | undefined,
): LoreState {
  if (!character || !item || !("lore_level" in item) || !("known_items" in character))
    return "known";
  if (loreLevel(item).dc === null) return "known";
  const known = character.known_items;
  const mark =
    known && typeof known === "object" ? (known as Record<string, unknown>)[item.id] : undefined;
  return mark === true ? "known" : mark === false ? "failed" : "unknown";
}

/** Item difícil que ninguém ensinou: não dá para usar. Os outros funcionam mesmo sem entender. */
export function loreBlocksUse(
  character: { known_items?: unknown } | null | undefined,
  item: LoreItem | null | undefined,
) {
  return !!item && loreState(character, item) !== "known" && loreLevel(item).key === "dificil";
}

/** Grava o resultado; `null` apaga a tentativa para o personagem poder rolar de novo. */
export async function saveLore(characterId: string, itemId: string, known: boolean | null) {
  const { data, error } = await supabase
    .from("characters")
    .select("known_items")
    .eq("id", characterId)
    .single();
  if (error) throw error;
  const next = { ...((data.known_items ?? {}) as Record<string, boolean>) };
  if (known === null) delete next[itemId];
  else next[itemId] = known;
  const { error: saveError } = await supabase
    .from("characters")
    .update({ known_items: next })
    .eq("id", characterId);
  if (saveError) throw saveError;
}
