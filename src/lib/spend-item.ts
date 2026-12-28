import { supabase } from "@/integrations/supabase/client";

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
