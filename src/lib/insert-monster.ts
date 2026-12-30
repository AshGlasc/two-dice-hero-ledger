import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";

/** Cria um monstro. Antes da migração 0039 o tipo e os traços não têm coluna: grava sem eles. */
export async function insertMonster({ nature, traits, ...row }: TablesInsert<"monsters">) {
  const typed = {
    ...row,
    ...(nature === undefined ? {} : { nature }),
    ...(traits === undefined ? {} : { traits }),
  };
  let made = await supabase.from("monsters").insert(typed).select("*").single();
  if (made.error?.code === "PGRST204")
    made = await supabase.from("monsters").insert(row).select("*").single();
  if (made.error) throw new Error(made.error.message);
  return made.data;
}
