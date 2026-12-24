import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { eyeAfter, eyeOf, eyeText } from "@/lib/eye";

const ownMoves = new Map<number, number>();
/** Este aparelho moveu o relógio para este passo há pouco e já avisou? */
export const movedEyeHere = (level: number) => Date.now() - (ownMoves.get(level) ?? 0) < 8000;

/**
 * Move o Olho da Matriz a partir do valor que está no banco, para dois avanços ao mesmo tempo
 * contarem os dois. Falha só avisa: nunca desfaz a descoberta ou o teste que a causou.
 */
export async function moveEye(delta: number, reason: string): Promise<boolean> {
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data, error } = await supabase
        .from("app_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw error;
      const before = eyeOf(data);
      if (before === null) return true; // O banco ainda não tem o relógio.
      const after = eyeAfter(before, delta);
      if (after === before) return true;
      ownMoves.set(after, Date.now());
      const { data: saved, error: saveError } = await supabase
        .from("app_settings")
        .update({ eye_level: after })
        .eq("id", 1)
        .eq("eye_level", before)
        .select("id");
      if (saveError || !saved?.length) ownMoves.delete(after);
      if (saveError) throw saveError;
      if (!saved?.length) continue; // Outra tela moveu antes: lê de novo.

      if (after > before) toast.warning(`Olho da Matriz: ${eyeText(after)}`);
      const { error: logError } = await supabase.from("combat_events").insert({
        character_id: null,
        character_name: "Olho da Matriz",
        description: `${after > before ? "avançou" : "recuou"} para ${after} de 6: ${reason}.`,
      });
      if (logError) console.error("Não foi possível registrar o Olho da Matriz.", logError);
      return true;
    }
    throw new Error("o relógio estava mudando em outra tela");
  } catch (error) {
    console.error(error);
    toast.error("Não foi possível mover o Olho da Matriz. O mestre pode ajustar no painel.");
    return false;
  }
}
