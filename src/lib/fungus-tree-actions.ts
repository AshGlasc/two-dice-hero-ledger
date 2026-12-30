import { supabase } from "@/integrations/supabase/client";
import { perkBlock, perkByKey, perkDependent, type PerkKey } from "@/lib/fungus-tree";
import { fungusUnlocked } from "@/lib/weapon-mods";

async function freshSheet(characterId: string) {
  const { data, error } = await supabase
    .from("characters")
    .select("*")
    .eq("id", characterId)
    .single();
  if (error) throw new Error(error.message);
  return data;
}

/** Pontos e melhorias mudam juntos, e só se ninguém mexeu neles desde a leitura. */
async function save(
  c: { id: string; skill_points: number; fungus_perks: string[] },
  perks: string[],
  points: number,
) {
  const { data, error } = await supabase
    .from("characters")
    .update({ fungus_perks: perks, skill_points: points })
    .eq("id", c.id)
    .eq("skill_points", c.skill_points)
    .filter("fungus_perks", "eq", `{${c.fungus_perks.join(",")}}`)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data.length) throw new Error("A ficha mudou em outra tela. Repetir a ação.");
}

export async function wakePerk(characterId: string, key: PerkKey) {
  const perk = perkByKey(key)!;
  const [c, settings] = await Promise.all([
    freshSheet(characterId),
    supabase.from("app_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (settings.error) throw new Error(settings.error.message);
  if (!fungusUnlocked(settings.data)) throw new Error("O fungo ainda dorme.");
  const block = perkBlock(c, perk);
  if (block) throw new Error(`${perk.name}: ${block}.`);
  await save(c, [...c.fungus_perks, key], c.skill_points - perk.cost);
}

/** Só o mestre: desfaz a troca e devolve os pontos. */
export async function sleepPerk(characterId: string, key: PerkKey) {
  const perk = perkByKey(key)!;
  const c = await freshSheet(characterId);
  if (!c.fungus_perks.includes(key)) throw new Error("Essa melhoria já foi desfeita.");
  const dependent = perkDependent(c, key);
  if (dependent) throw new Error(`${dependent.name} depende dela e sai primeiro.`);
  await save(
    c,
    c.fungus_perks.filter((k) => k !== key),
    c.skill_points + perk.cost,
  );
}

/** Marca da mensagem telepática em `sanity_whispers.skill_key`. */
export const NETWORK_KEY = "rede";
export const NETWORK_MAX = 300;

export async function sendThought(from: string, to: string, message: string) {
  const { error } = await supabase.from("sanity_whispers").insert({
    character_id: to,
    skill_key: NETWORK_KEY,
    skill_name: from,
    message,
  });
  if (error) throw new Error(error.message);
}
