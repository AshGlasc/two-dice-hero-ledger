import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { capacityOf, fits, isCarried, spacesUsed, type Incoming } from "@/lib/base";

/** Quanto o personagem carrega agora, direto do banco. `capacity` nulo = sem limite. */
export async function loadRoom(characterId: string) {
  const [who, bag, weapons] = await Promise.all([
    supabase.from("characters").select("*").eq("id", characterId).single(),
    supabase.from("backpack_items").select("name").eq("character_id", characterId),
    supabase.from("weapons").select("*").eq("character_id", characterId),
  ]);
  for (const r of [who, bag, weapons]) if (r.error) throw new Error(r.error.message);
  const items = bag.data ?? [];
  const carried = (weapons.data ?? []).filter(isCarried).length;
  return {
    name: who.data!.name,
    items,
    weapons: carried,
    used: spacesUsed(items, carried),
    capacity: capacityOf(who.data!),
  };
}

export const fullText = (name: string, used: number, capacity: number) =>
  `Mochila de ${name} sem espaço (${used}/${capacity}).`;

/** Barra o ganho de item por jogador quando não há espaço. */
export async function assertRoom(characterId: string, incoming: Incoming) {
  const room = await loadRoom(characterId);
  if (fits(room.items, room.weapons, incoming, room.capacity)) return;
  throw new Error(fullText(room.name, room.used, room.capacity!));
}

/** Aviso ao mestre depois de entregar. Falha de leitura não atrapalha a entrega já feita. */
export async function warnOverLimit(characterId: string) {
  const warning = await overLimit(characterId).catch(() => null);
  if (warning) toast.warning(warning);
}

/** Depois de uma entrega do mestre: texto do aviso se passou do limite, senão nulo. */
export async function overLimit(characterId: string) {
  const room = await loadRoom(characterId);
  if (room.capacity === null || room.used <= room.capacity) return null;
  return `${room.name} passou do limite da mochila (${room.used}/${room.capacity}).`;
}
