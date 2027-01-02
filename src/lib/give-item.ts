import { supabase } from "@/integrations/supabase/client";
import { isScrapName } from "@/lib/base";
import { rollTaint } from "@/lib/infection";
import type { Tables } from "@/integrations/supabase/types";

export type CatalogItemRow = Tables<"catalog_items">;

const sameItem = (x: Tables<"backpack_items">, item: CatalogItemRow) =>
  !x.document_id &&
  !x.tainted &&
  !!x.fungal === !!item.fungal &&
  x.name === item.name &&
  x.notes === item.description &&
  x.image_url === item.image_url &&
  (x.heal_hp ?? 0) === (item.heal_hp ?? 0) &&
  (x.restore_energy ?? 0) === (item.restore_energy ?? 0) &&
  (x.temp_shield ?? 0) === (item.temp_shield ?? 0) &&
  (x.survival_tag ?? "") === (item.survival_tag ?? "") &&
  JSON.stringify(x.skill_bonuses ?? {}) === JSON.stringify(item.skill_bonuses ?? {});

/** Entrega um item do catálogo a um personagem: armas vão para o arsenal, o resto para a mochila. */
export async function giveCatalogItem(item: CatalogItemRow, characterId: string) {
  if (item.category === "weapon") {
    const { error } = await supabase.from("weapons").insert({
      character_id: characterId,
      name: item.name,
      weapon_type: "Arma",
      damage: item.damage ?? "",
      ammo: item.ammo ?? "",
      notes: item.description,
      skill_key: item.skill_key ?? "ferramenta_fisica",
      range: item.range ?? 1,
      uses_max: item.uses_max ?? 0,
      uses_current: item.uses_max ?? 0,
      hand_slot: item.hand_slot,
      image_url: item.image_url,
      ...(item.traits?.length ? { traits: item.traits } : {}),
      // Arma do catálogo com melhoria já vem com a peça presa.
      ...(item.mod_key ? { mods: [item.mod_key] } : {}),
    });
    if (error) throw error;
    return "weapon" as const;
  }
  // Consumível repetido junta na mesma linha da mochila em vez de encher a lista.
  // Item que pode vir contaminado nunca junta: cada unidade tem a própria sorte.
  const risky = (item.taint_chance ?? 0) > 0;
  const stacks = item.category === "consumable" || isScrapName(item.name);
  if (stacks && !item.document_id && !risky) {
    const { data: same } = await supabase
      .from("backpack_items")
      .select("*")
      .eq("character_id", characterId)
      .eq("catalog_item_id", item.id);
    // Só junta com cópia igual: a mochila guarda o efeito de quando o item foi entregue.
    const row = same?.find((x) => sameItem(x, item));
    if (row) {
      const { data, error } = await supabase
        .from("backpack_items")
        .update({ quantity: row.quantity + 1 })
        .eq("id", row.id)
        .eq("quantity", row.quantity)
        .select("id");
      if (error) throw error;
      if (data.length) return "backpack" as const;
    }
  }
  const { error } = await supabase.from("backpack_items").insert({
    character_id: characterId,
    catalog_item_id: item.id,
    name: item.name,
    notes: item.description,
    category: item.category,
    quantity: 1,
    skill_bonuses: item.skill_bonuses,
    heal_hp: item.heal_hp ?? 0,
    restore_energy: item.restore_energy,
    temp_shield: item.temp_shield ?? 0,
    survival_tag: item.survival_tag ?? "",
    image_url: item.image_url,
    armor_part: item.armor_part,
    armor_reduction: item.armor_reduction,
    hand_slot: item.hand_slot,
    equipped: false,
    ...(item.mod_key ? { mod_key: item.mod_key } : {}),
    ...(item.document_id ? { document_id: item.document_id } : {}),
    ...(item.fungal ? { fungal: true } : {}),
    ...(risky && rollTaint(item.taint_chance) ? { tainted: true } : {}),
  });
  if (error) throw error;
  return "backpack" as const;
}
