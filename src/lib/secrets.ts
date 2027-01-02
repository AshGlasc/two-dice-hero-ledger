// Segredo pessoal: um objetivo escondido por personagem (tabela `character_secrets`, migração 0052).
// O banco só entrega a linha ao dono da ficha e ao mestre.

import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/** `available` é false enquanto a tabela não existe: nada sobre segredo aparece. */
export const secretQuery = (characterId: string) =>
  queryOptions({
    queryKey: ["character_secrets", characterId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("character_secrets")
        .select("*")
        .eq("character_id", characterId)
        .maybeSingle();
      if (error?.code === "PGRST205" || error?.code === "42P01")
        return { available: false as const, secret: null };
      if (error) throw error;
      return { available: true as const, secret: data };
    },
  });

/** Só o mestre. Texto novo é um objetivo novo: volta a estar em aberto. */
export async function saveSecret(characterId: string, body: string) {
  const { error } = await supabase
    .from("character_secrets")
    .upsert(
      { character_id: characterId, body: body.trim(), done: false },
      { onConflict: "character_id" },
    );
  if (error) throw error;
}

export async function markSecret(characterId: string, done: boolean) {
  const { data, error } = await supabase
    .from("character_secrets")
    .update({ done })
    .eq("character_id", characterId)
    .select("id");
  if (error) throw error;
  if (!data.length) throw new Error("O segredo não existe mais.");
}
