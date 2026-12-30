import { supabase } from "@/integrations/supabase/client";
import { perkBlock, perkByKey, perkDependent, type PerkKey } from "@/lib/fungus-tree";
import { talentBlock, talentCost, talentLevel, type TalentKey } from "@/lib/talents";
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

type Tree = "fungus_perks" | "talents";

/** Pontos e melhorias mudam juntos, e só se ninguém mexeu neles desde a leitura. */
async function save(
  c: { id: string; skill_points: number } & Record<Tree, string[]>,
  tree: Tree,
  keys: string[],
  points: number,
) {
  const { data, error } = await supabase
    .from("characters")
    .update({
      skill_points: points,
      ...(tree === "talents" ? { talents: keys } : { fungus_perks: keys }),
    })
    .eq("id", c.id)
    .eq("skill_points", c.skill_points)
    .filter(tree, "eq", `{${c[tree].join(",")}}`)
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
  await save(c, "fungus_perks", [...c.fungus_perks, key], c.skill_points - perk.cost);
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
    "fungus_perks",
    c.fungus_perks.filter((k) => k !== key),
    c.skill_points + perk.cost,
  );
}

export async function raiseTalent(characterId: string, key: TalentKey) {
  const c = await freshSheet(characterId);
  const block = talentBlock(c, key);
  if (block) throw new Error(`Talento: ${block}.`);
  const cost = talentCost(talentLevel(c, key));
  await save(c, "talents", [...c.talents, key], c.skill_points - cost);
}

/** Só o mestre: desce um nível e devolve os pontos. */
export async function lowerTalent(characterId: string, key: TalentKey) {
  const c = await freshSheet(characterId);
  const level = talentLevel(c, key);
  if (level === 0) throw new Error("Esse talento já foi desfeito.");
  const at = c.talents.indexOf(key);
  await save(
    c,
    "talents",
    c.talents.filter((_, i) => i !== at),
    c.skill_points + talentCost(level - 1),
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
