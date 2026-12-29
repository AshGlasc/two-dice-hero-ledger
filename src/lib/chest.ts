import { supabase } from "@/integrations/supabase/client";
import { parseChestItems, type ChestEntry } from "@/lib/passives";

const ATTEMPTS = 5;

/**
 * Muda o conteúdo de um baú só se ninguém mexeu nele desde a leitura; se mexeram, lê de novo e
 * repete. Assim duas pessoas nunca levam o mesmo item nem desfazem a retirada uma da outra.
 * `change` devolve null quando não há o que mudar; nesse caso o resultado é false.
 */
export async function updateChest(
  chestId: string,
  change: (list: ChestEntry[]) => ChestEntry[] | null,
): Promise<boolean> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { data: fresh, error: readError } = await supabase
      .from("battle_map_items")
      .select("chest_items")
      .eq("id", chestId)
      .maybeSingle();
    if (readError) throw readError;
    if (!fresh) throw new Error("Esse baú não existe mais.");

    const next = change(parseChestItems(fresh.chest_items));
    if (!next) return false;

    const { data: saved, error: saveError } = await supabase
      .from("battle_map_items")
      .update({ chest_items: next })
      .eq("id", chestId)
      .eq("chest_items", JSON.stringify(fresh.chest_items))
      .select("id");
    if (saveError) throw saveError;
    if (saved.length > 0) return true;
  }
  throw new Error("Baú em uso por outro personagem. Repetir em instantes.");
}
