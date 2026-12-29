import { supabase } from "@/integrations/supabase/client";
import type { BackpackItem } from "@/lib/rpg-queries";
import { maxEnergyFor } from "@/lib/survival";

/** Gasta 1 unidade só se a quantidade ainda é a que o jogador viu; `false` se mudou em outra tela. */
export async function spendUnit(item: { id: string; quantity: number }): Promise<boolean> {
  const rows = supabase.from("backpack_items");
  const { data, error } = await (
    item.quantity > 1 ? rows.update({ quantity: item.quantity - 1 }) : rows.delete()
  )
    .eq("id", item.id)
    .eq("quantity", item.quantity)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

/** Devolve a unidade gasta quando o efeito não aconteceu. */
export async function refundUnit(item: BackpackItem) {
  const rows = supabase.from("backpack_items");
  const { error } = await (item.quantity > 1
    ? rows
        .update({ quantity: item.quantity })
        .eq("id", item.id)
        .eq("quantity", item.quantity - 1)
    : rows.insert(item));
  if (error) console.error("Falha ao devolver o item.", error);
}

/**
 * Fome, sede e energia depois de comer ou beber. Lê e grava só se a energia ainda é a que foi lida:
 * duas comidas seguidas somam, uma não apaga a outra.
 */
export async function feedCharacter(
  id: string,
  patch: { hunger_state?: string; thirst_state?: string },
  restoreEnergy: number,
  bonus: { vigor: number; will: number },
) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: now, error: readError } = await supabase
      .from("characters")
      .select("*")
      .eq("id", id)
      .single();
    if (readError) throw readError;
    const energyMax = maxEnergyFor({ ...now, ...patch }, bonus.vigor, bonus.will);
    const { data: saved, error } = await supabase
      .from("characters")
      .update({
        ...patch,
        energia_atual: Math.min(now.energia_atual + restoreEnergy, energyMax),
        energia_maxima: energyMax,
      })
      .eq("id", id)
      .eq("energia_atual", now.energia_atual)
      .select("id");
    if (error) throw error;
    if (saved.length > 0) return;
  }
  throw new Error("A energia mudou em outra tela.");
}
