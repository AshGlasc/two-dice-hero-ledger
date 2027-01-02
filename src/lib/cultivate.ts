import { supabase } from "@/integrations/supabase/client";
import { assertRoom } from "@/lib/inventory";
import { canTurnFungal, FUNGAL_SUFFIX, improved } from "@/lib/fungal-items";
import { hasPerk } from "@/lib/fungus-tree";
import type { BackpackItem, Character } from "@/lib/rpg-queries";
import { refundUnit, spendUnit } from "@/lib/spend-item";

/** Energia que o fungo cobra para crescer num mantimento. */
export const CULTIVATE_ENERGY = 1;

/** O botão aparece? Só no que se consome, com número para melhorar. */
export const canCultivate = (item: BackpackItem, c: Character) =>
  hasPerk(c, "mantimentos") &&
  item.category === "consumable" &&
  !item.document_id &&
  canTurnFungal(item);

/** Por que este item não pode ser cultivado agora; null = pode. */
export function cultivateBlock(item: BackpackItem, c: Character): string | null {
  if (c.died_at) return "Mortos não cultivam.";
  if (item.analysis === 0) return "Cultivar exige análise da contaminação antes.";
  if (item.analysis !== 2) return "Análise inconclusiva: arriscado demais para cultivar.";
  if (item.tainted) return "Contaminado: o fungo comum não pega aqui.";
  if (c.energia_atual < CULTIVATE_ENERGY) return `Cultivar pede ${CULTIVATE_ENERGY} de energia.`;
  return null;
}

/** Soma energia só se ninguém mexeu nela desde a leitura. */
async function moveEnergy(id: string, from: number, by: number) {
  const { data, error } = await supabase
    .from("characters")
    .update({ energia_atual: from + by })
    .eq("id", id)
    .eq("energia_atual", from)
    .select("id");
  if (error) throw new Error(error.message);
  return data.length > 0;
}

/** Transforma 1 unidade no mantimento de micélio. Relê tudo: outro aparelho pode ter mudado. */
export async function cultivate(itemId: string, characterId: string) {
  const [host, bag] = await Promise.all([
    supabase.from("characters").select("*").eq("id", characterId).single(),
    supabase.from("backpack_items").select("*").eq("character_id", characterId),
  ]);
  if (host.error) throw new Error(host.error.message);
  if (bag.error) throw new Error(bag.error.message);
  const c = host.data;
  const item = bag.data.find((x) => x.id === itemId);
  if (!item || !canCultivate(item, c)) throw new Error("Esse item não pode ser cultivado.");
  const block = cultivateBlock(item, c);
  if (block) throw new Error(block);
  // Separar uma unidade de uma pilha cria um item novo na mochila: precisa de espaço.
  if (item.quantity > 1) await assertRoom(characterId, { name: `${item.name}${FUNGAL_SUFFIX}` });

  if (!(await moveEnergy(c.id, c.energia_atual, -CULTIVATE_ENERGY)))
    throw new Error("A energia mudou em outra tela. Repetir a ação.");
  const giveBack = async () => {
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const { data } = await supabase.from("characters").select("*").eq("id", c.id).single();
        if (data && (await moveEnergy(c.id, data.energia_atual, CULTIVATE_ENERGY))) return;
      }
    } catch (error) {
      // Erro de rede: pode ter gravado. Repetir daria energia a mais.
      console.error("A energia do cultivo pode não ter voltado.", error);
    }
  };
  let spent = false;
  try {
    spent = await spendUnit(item);
  } finally {
    if (!spent) await giveBack();
  }
  if (!spent) throw new Error("O item já foi usado ou alterado.");

  const { id: _id, created_at: _createdAt, ...base } = item;
  const grown = {
    ...base,
    ...improved(item),
    name: `${item.name}${FUNGAL_SUFFIX}`,
    fungal: true,
    quantity: 1,
  };
  const same = bag.data.find(
    (x) =>
      x.fungal &&
      !x.tainted &&
      x.analysis === 2 &&
      x.name === grown.name &&
      x.heal_hp === grown.heal_hp &&
      x.restore_energy === grown.restore_energy &&
      x.temp_shield === grown.temp_shield,
  );
  let failure: { message: string } | null = null;
  if (same) {
    const { data, error } = await supabase
      .from("backpack_items")
      .update({ quantity: same.quantity + 1 })
      .eq("id", same.id)
      .eq("quantity", same.quantity)
      .select("id");
    if (data?.length) return grown.name;
    failure = error;
  }
  if (!failure) ({ error: failure } = await supabase.from("backpack_items").insert(grown));
  if (!failure) return grown.name;

  // A resposta pode ter se perdido com o item já guardado: devolver aí daria dois por um.
  const total = (rows: BackpackItem[]) =>
    rows.reduce((sum, x) => sum + (x.name === grown.name ? x.quantity : 0), 0);
  const { data: now } = await supabase
    .from("backpack_items")
    .select("*")
    .eq("character_id", characterId);
  if (!now)
    throw new Error(
      "A conexão caiu no meio do cultivo. Se o item sumiu, o mestre entrega de novo.",
    );
  if (total(now) > total(bag.data)) return grown.name;
  await refundUnit(item);
  await giveBack();
  throw new Error(failure.message);
}
