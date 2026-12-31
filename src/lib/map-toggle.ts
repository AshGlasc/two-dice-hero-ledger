import { supabase } from "@/integrations/supabase/client";
import type { Terrain, TileImages } from "@/lib/combat";
import { toggleObject } from "@/lib/map-pieces";

/**
 * Abre, acende ou quebra o objeto de uma casa. Lê o mapa mais novo e só grava se ninguém mexeu
 * nele no meio do caminho, para dois jogadores não apagarem a mudança um do outro.
 */
export async function toggleMapObject(key: string, isMaster: boolean) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: map, error } = await supabase
      .from("battle_map")
      .select("terrain, tile_images, updated_at")
      .eq("id", 1)
      .single();
    if (error) throw new Error(error.message);
    const result = toggleObject(
      {
        terrain: (map.terrain ?? {}) as Terrain,
        tile_images: (map.tile_images ?? {}) as TileImages,
      },
      key,
      isMaster,
    );
    if (!result || "blocked" in result) return result;
    const { data: saved, error: saveError } = await supabase
      .from("battle_map")
      .update({ ...result.tiles, updated_at: new Date().toISOString() })
      .eq("id", 1)
      .eq("updated_at", map.updated_at)
      .select("id")
      .maybeSingle();
    if (saveError) throw new Error(saveError.message);
    if (saved) return result;
  }
  throw new Error("O mapa está sendo alterado por outra pessoa. Repetir em instantes.");
}

/** Troca só o tempo ou só a luz, sobre o mapa que está no banco agora. Usar por `useSceneKey`. */
export async function setSceneKey(key: string, value: string) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: map, error } = await supabase
      .from("battle_map")
      .select("tile_images, updated_at")
      .eq("id", 1)
      .single();
    if (error) throw new Error(error.message);
    const { data: saved, error: saveError } = await supabase
      .from("battle_map")
      .update({
        tile_images: { ...((map.tile_images ?? {}) as TileImages), [key]: value },
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1)
      .eq("updated_at", map.updated_at)
      .select("id")
      .maybeSingle();
    if (saveError) throw new Error(saveError.message);
    if (saved) return;
  }
  throw new Error("O mapa está sendo alterado por outra pessoa. Repetir em instantes.");
}
