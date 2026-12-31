import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { setSceneKey } from "@/lib/map-toggle";
import type { BattleMap } from "@/lib/rpg-queries";

type MapPatch = Partial<
  Pick<
    BattleMap,
    | "cols"
    | "rows"
    | "background_url"
    | "theater_background_url"
    | "terrain"
    | "tile_images"
    | "fog"
    | "gm_tile_notes"
    | "clue_points"
  >
>;
const KEY = ["battle_map"];

let lastSave = 0;
/** Este aparelho salvou o mapa há pouco? Então avisos ao vivo podem ser ecos de uma versão velha. */
export const savedMapRecently = () => Date.now() - lastSave < 15_000;

/** O mapa mudou no banco por outro caminho (montar cena): a tela mostra o novo e ignora ecos velhos. */
export function mapSavedElsewhere(qc: QueryClient, patch: MapPatch) {
  lastSave = Date.now();
  void qc.cancelQueries({ queryKey: KEY });
  qc.setQueryData<BattleMap>(KEY, (old) => (old ? { ...old, ...patch } : old));
}

export function useBattleMap() {
  const qc = useQueryClient();
  return useMutation({
    // Um salvamento por vez, na ordem: com internet lenta, o antigo não passa por cima do novo.
    scope: { id: "battle_map" },
    mutationFn: async (patch: MapPatch) => {
      const { error } = await supabase
        .from("battle_map")
        .upsert({ id: 1, ...patch, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onMutate: (patch) => {
      lastSave = Date.now();
      // Uma leitura começada antes desta mudança não pode chegar depois e apagá-la da tela.
      void qc.cancelQueries({ queryKey: KEY });
      qc.setQueryData<BattleMap>(KEY, (old) => (old ? { ...old, ...patch } : old));
    },
    onSettled: () => {
      lastSave = Date.now();
    },
    onError: (e) => {
      console.error(e);
      toast.error("Não foi possível salvar o mapa.");
      qc.invalidateQueries({ queryKey: KEY });
    },
  });
}

/** Tempo e luz da cena, na mesma fila do pincel: um traço ainda salvando não desfaz o clima. */
export function useSceneKey() {
  const mark = () => {
    lastSave = Date.now();
  };
  return useMutation({
    scope: { id: "battle_map" },
    mutationFn: (v: { key: string; value: string }) => setSceneKey(v.key, v.value),
    onMutate: mark,
    onSettled: mark,
    onError: (e) => {
      console.error(e);
      toast.error("Não foi possível mudar o clima.");
    },
  });
}
