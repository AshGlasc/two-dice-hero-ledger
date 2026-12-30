import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { infectedMonster } from "@/lib/infected";

/**
 * O corpo tomado pelo fungo vira inimigo: ficha no bestiário e, se estava em cena, ocupa o lugar
 * do personagem. Quem chama já garantiu, no banco, que isso acontece uma vez só.
 */
export async function raiseInfected(who: {
  characterId: string;
  name: string;
  avatarUrl: string;
}): Promise<void> {
  try {
    // Primeiro o corpo: se a rede cair no meio, a cena não fica com um morto de pé.
    const { data: bodies, error } = await supabase
      .from("combatants")
      .select("*")
      .eq("character_id", who.characterId);
    if (error) throw new Error(error.message);
    for (const x of bodies) {
      const { error: bodyError } = await supabase
        .from("combatants")
        .update({
          pos_x: null,
          pos_y: null,
          hp_current: 0,
          downed: {
            until: null,
            part: "tronco",
            ...(x.downed as object | null),
            cause: "fungo",
            dead: true,
          },
        })
        .eq("id", x.id);
      if (bodyError) throw new Error(bodyError.message);
    }

    const risen = infectedMonster(who.name, who.avatarUrl);
    let made = await supabase
      .from("monsters")
      .insert({ ...risen, nature: "fungal" })
      .select("id")
      .single();
    // Antes da migração 0039 não existe a coluna do tipo.
    if (made.error?.code === "PGRST204")
      made = await supabase.from("monsters").insert(risen).select("id").single();
    if (made.error) throw new Error(made.error.message);

    for (const x of bodies) {
      const { data: added, error: addError } = await supabase
        .from("combatants")
        .insert({
          kind: "monster",
          monster_id: made.data.id,
          name: risen.name,
          hp_current: risen.hp_max,
          hp_max: risen.hp_max,
          defense: risen.defense,
          attack_bonus: risen.attack_bonus,
          initiative_bonus: risen.initiative_bonus,
          initiative: x.initiative,
          pos_x: x.pos_x,
          pos_y: x.pos_y,
        })
        .select("id")
        .single();
      if (addError) throw new Error(addError.message);
      // Se era a vez do corpo, a vez é de quem levantou: sem isso a luta parava num morto.
      const { error: turnError } = await supabase
        .from("combat_state")
        .update({ current_combatant_id: added.id })
        .eq("current_combatant_id", x.id);
      if (turnError) throw new Error(turnError.message);
    }
    const text = `O corpo de ${who.name} se levanta.`;
    toast.error(text);
    if (bodies.length > 0)
      await supabase
        .from("combat_events")
        .insert({ character_id: who.characterId, character_name: who.name, description: text });
  } catch (error) {
    console.error(error);
    toast.error(`O infectado não levantou: ${(error as Error).message}`);
  }
}
