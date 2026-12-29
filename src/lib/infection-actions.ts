import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import {
  ANTIFUNGAL,
  fungalEffectOf,
  infectionEffect,
  INFECTION_MAX,
  infectionOf,
  isFungusFree,
  NICLES_BASE,
} from "@/lib/infection";
import { SANITY_MAX, SANITY_MAX_FREE, sanityOf } from "@/lib/sanity";

type Change = {
  infection?: number;
  fungus?: string;
  sanity_current?: number;
  sanity_max?: number;
};

/**
 * Muda a infecção a partir do que está no banco, para duas telas não se atropelarem.
 * Devolve null se nada mudou.
 */
async function changeHost(
  characterId: string,
  next: (now: { infection: number; fungusFree: boolean; sanity: number }) => Change | null,
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: c, error } = await supabase
      .from("characters")
      .select("*")
      .eq("id", characterId)
      .single();
    if (error) throw new Error(error.message);
    const change = next({
      infection: infectionOf(c),
      fungusFree: isFungusFree(c),
      sanity: sanityOf(c),
    });
    if (!change) return null;
    const { data, error: saveError } = await supabase
      .from("characters")
      .update(change)
      .eq("id", characterId)
      .eq("infection", c.infection)
      .select("id");
    if (saveError) throw new Error(saveError.message);
    if (data.length > 0) return { name: c.name, ...change };
  }
  throw new Error("a ficha estava mudando em outra tela");
}

/** Sobe ou desce estágios (0 a 3). */
export const changeInfection = (characterId: string, delta: number) =>
  changeHost(characterId, ({ infection }) => {
    const value = Math.min(INFECTION_MAX, Math.max(0, infection + delta));
    return value === infection ? null : { infection: value };
  });

export const setFungus = (characterId: string, fungus: "base" | "none") =>
  changeHost(characterId, ({ fungusFree, sanity }) =>
    fungusFree === (fungus === "none")
      ? null
      : {
          fungus,
          // Mente inteira continua inteira no limite maior.
          ...(fungus === "none" && sanity === SANITY_MAX
            ? { sanity_current: SANITY_MAX_FREE, sanity_max: SANITY_MAX_FREE }
            : {}),
        },
  );

/** O remédio também tira a condição de quem está em cena, com o prazo dela. */
async function clearInfectedCondition(characterId: string) {
  const { data, error } = await supabase
    .from("combatants")
    .select("*")
    .eq("character_id", characterId);
  if (error) throw new Error(error.message);
  let cleared = false;
  for (const x of data) {
    if (!x.conditions.includes("Infectado")) continue;
    const durations = { ...((x.condition_durations ?? {}) as Record<string, number>) };
    delete durations["Infectado"];
    const { error: saveError } = await supabase
      .from("combatants")
      .update({
        conditions: x.conditions.filter((name) => name !== "Infectado"),
        condition_durations: durations,
      })
      .eq("id", x.id);
    if (saveError) throw new Error(saveError.message);
    cleared = true;
  }
  return cleared;
}

/**
 * O que o fungo faz com quem usou o item: remédio cura, cápsula conecta, item contaminado infecta.
 * Devolve o texto para o registro da cena, ou null se não gravou: quem chamou devolve o item.
 * `other` é o nome de quem recebeu o item das mãos de outra pessoa.
 */
export async function applyFungalItem(
  item: { name: string; survival_tag?: string | null; tainted?: boolean | null },
  characterId: string,
  other?: string,
): Promise<string | null> {
  const effect = fungalEffectOf(item);
  if (!effect && !item.tainted) return "";
  try {
    if (effect === ANTIFUNGAL) {
      const healed = await changeInfection(characterId, -INFECTION_MAX);
      const cured = (await clearInfectedCondition(characterId)) || healed;
      const text = cured ? "A infecção cede." : "Nada para curar.";
      toast.success(text);
      return ` ${text}`;
    }
    if (effect === NICLES_BASE) {
      const linked = await setFungus(characterId, "base");
      const text = linked ? "O Nicles Base se instala." : "O fungo já estava ali.";
      toast(text);
      return ` ${text}`;
    }
    const caught = await changeInfection(characterId, 1);
    if (other) {
      toast.warning(`${item.name} estava contaminado: infecção em ${other}.`);
      return ` ${item.name} estava contaminado: infecção em ${other}.`;
    }
    toast.warning("Gosto de metal. Um zumbido começa atrás dos olhos.", {
      ...(caught ? { description: infectionEffect({ infection: caught.infection ?? 0 }) } : {}),
    });
    return caught ? ` ${item.name} estava contaminado.` : "";
  } catch (error) {
    console.error(error);
    toast.error(`O efeito do item não foi gravado: ${(error as Error).message}`);
    return null;
  }
}
