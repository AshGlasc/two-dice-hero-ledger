import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";

/** Cria um monstro. Coluna de migração ainda não aplicada (0039: tipo e traços; 0040: lado) fica de fora. */
export async function insertMonster(row: TablesInsert<"monsters">) {
  const rest = { ...row };
  for (;;) {
    const { data, error } = await supabase.from("monsters").insert(rest).select("*").single();
    if (!error) return data;
    const missing = (["side", "nature", "traits"] as const).find(
      (key) => key in rest && error.message.includes(`'${key}'`),
    );
    if (error.code !== "PGRST204" || !missing) throw new Error(error.message);
    delete rest[missing];
  }
}
