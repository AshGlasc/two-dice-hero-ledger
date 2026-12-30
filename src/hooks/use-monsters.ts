import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Monster } from "@/lib/rpg-queries";

type MonsterPatch = Partial<Omit<Monster, "id" | "created_at">>;
const KEY = ["monsters"];
const SAVE = ["monster-save"];

export function useMonsters() {
  const qc = useQueryClient();

  const create = useMutation({
    mutationFn: async (
      monster: Pick<Monster, "name" | "body_type" | "body_parts"> &
        Partial<Pick<Monster, "nature" | "traits">>,
    ) => {
      const { data, error } = await supabase.from("monsters").insert(monster).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: (m) => {
      qc.setQueryData<Monster[]>(KEY, (old) => (old ? [...old, m] : [m]));
    },
    onError: (e) => {
      console.error(e);
      toast.error("Não foi possível criar o monstro.");
    },
  });

  const update = useMutation({
    // Um de cada vez: toques seguidos gravam na ordem em que foram dados.
    mutationKey: SAVE,
    scope: { id: "monster-save" },
    mutationFn: async ({ id, patch }: { id: string; patch: MonsterPatch }) => {
      const { data, error } = await supabase
        .from("monsters")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onMutate: async ({ id, patch }) => {
      const previous = qc.getQueryData<Monster[]>(KEY);
      // A tela muda antes de qualquer espera: o toque seguinte já parte deste.
      qc.setQueryData<Monster[]>(KEY, (old) =>
        old?.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      );
      await qc.cancelQueries({ queryKey: KEY }, { revert: false });
      return { previous };
    },
    onSuccess: (monster) => {
      // Com outra gravação na fila, a resposta desta já nasceu velha.
      if (qc.isMutating({ mutationKey: SAVE }) > 1) return;
      qc.setQueryData<Monster[]>(KEY, (old) =>
        old?.map((current) => (current.id === monster.id ? monster : current)),
      );
    },
    onError: (e, _variables, context) => {
      console.error(e);
      toast.error("Não foi possível salvar o monstro.");
      // Com outra gravação na fila, a última acerta a tela; desfazer aqui apagaria os toques dela.
      if (qc.isMutating({ mutationKey: SAVE }) > 1) return;
      if (context?.previous) qc.setQueryData(KEY, context.previous);
      void qc.invalidateQueries({ queryKey: KEY });
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("monsters").delete().eq("id", id);
      if (error) throw error;
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: KEY });
      const previous = qc.getQueryData<Monster[]>(KEY);
      qc.setQueryData<Monster[]>(KEY, (old) => old?.filter((m) => m.id !== id));
      return { previous };
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["combat"] });
    },
    onError: (e, _id, context) => {
      console.error(e);
      toast.error("Não foi possível apagar o monstro.");
      if (context?.previous) qc.setQueryData(KEY, context.previous);
    },
  });

  return { create, update, remove };
}
