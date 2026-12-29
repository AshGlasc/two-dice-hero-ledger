import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import {
  sanityAfter,
  sanityMaxOf,
  sanityOf,
  SANITY_AFTER_SCAR,
  SANITY_LOW,
  SANITY_MAX,
  type Scar,
} from "@/lib/sanity";

const EDGE_LINES = [
  "O ar falta. Três saídas. Ainda dá tempo.",
  "Já foi pior. Não foi?",
  "Alguma coisa por dentro está cedendo.",
];

/**
 * Muda a sanidade a partir do valor que está no banco, para duas telas nunca se atropelarem.
 * Falha só avisa: a perda nunca impede o golpe ou o teste que a causou. Devolve false se falhou.
 * `quiet` não mostra aviso; `secret` não entra no registro da mesa.
 */
export async function changeSanity(
  characterId: string,
  delta: number,
  reason: string,
  { quiet = false, secret = false }: { quiet?: boolean; secret?: boolean } = {},
): Promise<boolean> {
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: c, error } = await supabase
        .from("characters")
        .select("*")
        .eq("id", characterId)
        .maybeSingle();
      if (error) throw error;
      if (!c) return true;
      const before = sanityOf(c);
      const after = sanityAfter(c, delta);
      if (after === before) return true;
      const { data: saved, error: saveError } = await supabase
        .from("characters")
        .update({ sanity_current: after, sanity_max: sanityMaxOf(c) })
        .eq("id", characterId)
        .eq("sanity_current", c.sanity_current)
        .select("id");
      if (saveError) throw saveError;
      if (!saved?.length) continue; // Outra tela mudou antes: lê de novo.

      const points = Math.abs(after - before);
      const text =
        after < before
          ? `${c.name} perdeu ${points} de sanidade: ${reason}.${after === 0 ? " A mente cedeu." : ""}`
          : `${c.name} recuperou ${points} de sanidade: ${reason}.`;
      if (!quiet) toast[after < before ? "warning" : "success"](text);
      if (!secret) {
        const { error: logError } = await supabase
          .from("combat_events")
          .insert({ character_id: characterId, character_name: c.name, description: text });
        if (logError) console.error("Não foi possível registrar a sanidade.", logError);
      }
      if (before > SANITY_LOW && after <= SANITY_LOW && after > 0) {
        const { error: whisperError } = await supabase.from("sanity_whispers").insert({
          character_id: characterId,
          skill_key: "vontade",
          skill_name: "Vontade",
          message: EDGE_LINES[Math.floor(Math.random() * EDGE_LINES.length)]!,
        });
        if (whisperError) console.error("Não foi possível sussurrar.", whisperError);
      }
      return true;
    }
    throw new Error("a ficha estava mudando em outra tela");
  } catch (error) {
    console.error(error);
    toast.error("Não foi possível mudar a sanidade. O mestre pode ajustar no painel.");
    return false;
  }
}

/** Lista de cicatrizes que está no banco agora, para não regravar uma lista velha. */
async function freshScars(characterId: string) {
  const { data, error } = await supabase
    .from("characters")
    .select("*")
    .eq("id", characterId)
    .single();
  if (error) throw new Error(error.message);
  return data.scars ?? [];
}

/**
 * Grava a cicatriz (ou só a volta, para quem já tem todas) e devolve a sanidade a 3.
 * Devolve false se a escolha já foi feita em outro aparelho.
 */
export async function takeScar(character: { id: string; name: string }, scar: Scar | null) {
  const scars = scar ? await freshScars(character.id) : [];
  const { data, error } = await supabase
    .from("characters")
    .update({
      sanity_current: SANITY_AFTER_SCAR,
      sanity_max: SANITY_MAX,
      ...(scar ? { scars: [...scars, scar.key] } : {}),
    })
    .eq("id", character.id)
    .eq("sanity_current", 0)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) return false;
  if (!scar) return true;
  const { error: logError } = await supabase.from("combat_events").insert({
    character_id: character.id,
    character_name: character.name,
    description: `${character.name} ganhou uma cicatriz: ${scar.name}.`,
  });
  if (logError) console.error("Não foi possível registrar a cicatriz.", logError);
  return true;
}

/** Junta uma sequela às marcas da ficha, a partir da lista que está no banco. */
export async function addSequela(characterId: string, key: string) {
  const scars = await freshScars(characterId);
  if (scars.includes(key)) return;
  const { error } = await supabase
    .from("characters")
    .update({ scars: [...scars, key] })
    .eq("id", characterId);
  if (error) throw new Error(error.message);
}

export async function eraseScar(characterId: string, scar: { key: string }) {
  const scars = await freshScars(characterId);
  const { error } = await supabase
    .from("characters")
    .update({ scars: scars.filter((key) => key !== scar.key) })
    .eq("id", characterId);
  if (error) throw new Error(error.message);
}
