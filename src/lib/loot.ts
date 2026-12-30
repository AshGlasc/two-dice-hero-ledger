import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { giveCatalogItem, type CatalogItemRow } from "@/lib/give-item";
import { parseChestItems, type ChestEntry } from "@/lib/passives";
import { formatMoney } from "@/lib/phone";

/** Ícone da bolsa que o banco cria quando um NPC cai (migração 0036). */
export const BAG_ICON = "🎒";

type NpcSheet = { money?: number | null; loot?: unknown };

/** Antes da migração 0036 a coluna não vem na linha: tudo sobre pertences fica escondido. */
export const hasLoot = (row: object | null | undefined) => !!row && "loot" in row;

/** O que a ficha manda o NPC carregar: o dinheiro dela e os itens. */
export function sheetLoot(npc: NpcSheet | null | undefined): ChestEntry[] {
  const money = npc?.money ?? 0;
  return [
    ...(money > 0 ? [{ uid: "dinheiro", catalog_item_id: "", name: "Dinheiro", money }] : []),
    ...parseChestItems(npc?.loot),
  ];
}

/** O que este NPC tem agora. Sem lista própria, vale a da ficha. */
export const lootOf = (x: { loot?: unknown }, npc: NpcSheet | null | undefined) =>
  x.loot == null ? sheetLoot(npc) : parseChestItems(x.loot);

export const entryName = (entry: ChestEntry) =>
  entry.money ? `${formatMoney(entry.money)} rupias` : entry.name;

/** Aviso para quando NPCs saem de cena levando o que pegaram. Vazio = nada se perde. */
export function lootWarning(leaving: { kind: string; name: string; loot?: unknown }[]) {
  const lost = leaving.flatMap((x) =>
    x.kind === "monster" && x.loot != null
      ? parseChestItems(x.loot).map((e) => `${entryName(e)} (${x.name})`)
      : [],
  );
  return lost.length
    ? `\n\nVai sumir junto o que NPCs pegaram ou ainda carregam: ${lost.join(", ")}. Para guardar, cancele e solte no chão pelo botão Pertences.`
    : "";
}

const ATTEMPTS = 5;

/** Muda o que um NPC em cena carrega, só se ninguém mexeu desde a leitura (como `updateChest`). */
export async function changeLoot(
  combatantId: string,
  npc: NpcSheet | null | undefined,
  change: (list: ChestEntry[]) => ChestEntry[] | null,
): Promise<boolean> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { data: fresh, error: readError } = await supabase
      .from("combatants")
      .select("loot")
      .eq("id", combatantId)
      .maybeSingle();
    if (readError) throw readError;
    if (!fresh) throw new Error("Esse NPC não está mais em cena.");

    const next = change(lootOf(fresh, npc));
    if (!next) return false;

    const update = supabase
      .from("combatants")
      .update({ loot: next as Json })
      .eq("id", combatantId);
    const { data: saved, error: saveError } = await (
      fresh.loot === null ? update.is("loot", null) : update.eq("loot", JSON.stringify(fresh.loot))
    ).select("id");
    if (saveError) throw saveError;
    if (saved.length > 0) return true;
  }
  throw new Error("Os pertences mudaram em outra tela. Repetir a ação.");
}

/** Soma dinheiro à carteira sem apagar o que outra tela somou ao mesmo tempo. */
export async function addMoney(characterId: string, amount: number) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { data: who, error: readError } = await supabase
      .from("characters")
      .select("money")
      .eq("id", characterId)
      .single();
    if (readError) throw readError;
    const { data: saved, error } = await supabase
      .from("characters")
      .update({ money: who.money + amount })
      .eq("id", characterId)
      .eq("money", who.money)
      .select("id");
    if (error) throw error;
    if (saved.length > 0) return;
  }
  throw new Error("A carteira mudou em outra tela. Repetir a ação.");
}

/** Entrega o que saiu de um baú, de uma bolsa ou da mão de um NPC. */
export async function deliverEntry(
  entry: ChestEntry,
  characterId: string,
  catalog: CatalogItemRow[],
): Promise<"money" | "weapon" | "backpack"> {
  if (entry.money) {
    await addMoney(characterId, entry.money);
    return "money";
  }
  let item = catalog.find((x) => x.id === entry.catalog_item_id);
  if (!item) {
    const { data, error } = await supabase
      .from("catalog_items")
      .select("*")
      .eq("id", entry.catalog_item_id)
      .maybeSingle();
    if (error) throw error;
    item = data ?? undefined;
  }
  if (!item) {
    // Apagado do catálogo depois de guardado: chega só com o nome, para não travar o resto.
    const { error } = await supabase
      .from("backpack_items")
      .insert({ character_id: characterId, name: entry.name });
    if (error) throw error;
    return "backpack";
  }
  return giveCatalogItem(item, characterId);
}

export const newEntry = (item: { id: string; name: string }): ChestEntry => ({
  uid: crypto.randomUUID(),
  catalog_item_id: item.id,
  name: item.name,
});
