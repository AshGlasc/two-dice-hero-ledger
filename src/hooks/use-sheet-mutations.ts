import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import {
  sheetQueryKey,
  type BackpackItem,
  type Character,
  type CharacterSheet,
  type Weapon,
} from "@/lib/rpg-queries";

type CharacterPatch = Partial<
  Pick<
    Character,
    | "name"
    | "player_name"
    | "concept"
    | "notes"
    | "intelecto"
    | "psique"
    | "fisico"
    | "motor"
    | "avatar_url"
    | "money"
    | "level"
    | "skill_points"
    | "sanity_current"
    | "sanity_max"
    | "energia_atual"
    | "energia_maxima"
    | "died_at"
    | "vicio"
    | "conforto"
    | "hunger_state"
    | "thirst_state"
  >
>;
type WeaponInput = Pick<Weapon, "name" | "weapon_type" | "damage" | "ammo" | "notes"> &
  Partial<
    Pick<
      Weapon,
      "skill_key" | "range" | "uses_max" | "uses_current" | "hand_slot" | "image_url" | "traits"
    >
  >;
type BackpackInput = Pick<BackpackItem, "name" | "quantity" | "notes"> &
  Partial<
    Pick<
      BackpackItem,
      | "skill_bonuses"
      | "armor_part"
      | "armor_reduction"
      | "equipped"
      | "hand_slot"
      | "image_url"
      | "survival_tag"
      | "tainted"
      | "analysis"
    >
  >;

function onSaveError(error: unknown) {
  console.error(error);
  toast.error("Não foi possível salvar. Repetir a ação.");
}

export function useSheetMutations(characterId: string) {
  const qc = useQueryClient();
  const key = sheetQueryKey(characterId);

  const patchCache = (fn: (sheet: CharacterSheet) => CharacterSheet) => {
    qc.setQueryData<CharacterSheet | null>(key, (old) => (old ? fn(old) : old));
  };
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const refreshGroup = () => qc.invalidateQueries({ queryKey: ["group"] });

  const updateCharacter = useMutation({
    mutationFn: async (patch: CharacterPatch) => {
      const { error } = await supabase.from("characters").update(patch).eq("id", characterId);
      if (error) throw error;
    },
    onMutate: (patch) => patchCache((s) => ({ ...s, character: { ...s.character, ...patch } })),
    onError: (e) => {
      onSaveError(e);
      refresh();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["characters"] });
      qc.invalidateQueries({ queryKey: ["group"] });
    },
  });

  /** Gasta (1) ou devolve (−1) um ponto. A perícia só muda se a reserva era a que está na tela. */
  const moveSkillPoint = useMutation({
    mutationFn: async (move: { skillKey: string; bonus: number; points: number; by: 1 | -1 }) => {
      const reserve = async (from: number, to: number) => {
        const { data, error } = await supabase
          .from("characters")
          .update({ skill_points: to })
          .eq("id", characterId)
          .eq("skill_points", from)
          .select("id");
        if (error) throw error;
        return data.length > 0;
      };
      if (!(await reserve(move.points, move.points - move.by)))
        throw new Error("Os pontos mudaram em outra tela. Conferir o valor atual.");
      const { error } = await supabase
        .from("character_skills")
        .upsert(
          { character_id: characterId, skill_key: move.skillKey, bonus: move.bonus + move.by },
          { onConflict: "character_id,skill_key" },
        );
      if (error) {
        const undone = await reserve(move.points - move.by, move.points).catch(() => false);
        throw new Error(
          undone
            ? "Não foi possível salvar. Nenhum ponto mudou."
            : "A conexão caiu no meio: a reserva de pontos mudou, mas a perícia não. Correção com o mestre.",
        );
      }
    },
    onError: (e) => toast.error(e.message),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["characters"] });
      void refreshGroup();
      return refresh();
    },
  });

  const addWeapon = useMutation({
    mutationFn: async (input: WeaponInput) => {
      const { error } = await supabase
        .from("weapons")
        .insert({ ...input, character_id: characterId });
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      refreshGroup();
    },
    onError: onSaveError,
  });

  const updateWeapon = useMutation({
    // Só os campos mudados: mandar a linha inteira traria de volta valores velhos da tela.
    mutationFn: async ({ id, ...patch }: Partial<WeaponInput> & { id: string }) => {
      let query = supabase.from("weapons").update(patch).eq("id", id);
      // Arma derrubada só volta para a mão quando alguém a pega no mapa.
      if (patch.hand_slot) query = query.neq("hand_slot", "ground");
      const { error } = await query;
      if (error) throw error;
    },
    // Toques rápidos somam: a tela muda na hora e as gravações saem uma de cada vez, em ordem.
    mutationKey: ["weapon", characterId],
    scope: { id: `weapon-${characterId}` },
    onMutate: async ({ id, ...patch }) => {
      // Texto digitado fica no próprio campo até salvar: se falhar, não se perde.
      const shown = Object.fromEntries(
        Object.entries(patch).filter(
          ([k, v]) => typeof v !== "string" || k === "hand_slot" || k === "skill_key",
        ),
      );
      patchCache((s) => ({
        ...s,
        weapons: s.weapons.map((w) => (w.id === id ? { ...w, ...shown } : w)),
      }));
      await qc.cancelQueries({ queryKey: key });
    },
    onError: onSaveError,
    onSettled: () => {
      // Só a última gravação busca do banco, para não trazer um valor do meio do caminho.
      if (qc.isMutating({ mutationKey: ["weapon", characterId] }) > 1) return;
      void refresh();
      void refreshGroup();
    },
  });

  const deleteWeapon = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("weapons").delete().eq("id", id);
      if (error) throw error;
    },
    onMutate: (id) => patchCache((s) => ({ ...s, weapons: s.weapons.filter((w) => w.id !== id) })),
    onError: (e) => {
      onSaveError(e);
      refresh();
    },
    onSuccess: refreshGroup,
  });

  const addItem = useMutation({
    mutationFn: async (input: BackpackInput) => {
      const { error } = await supabase
        .from("backpack_items")
        .insert({ ...input, character_id: characterId });
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      refreshGroup();
    },
    onError: onSaveError,
  });

  const updateItem = useMutation({
    mutationFn: async ({ id, ...patch }: Partial<BackpackInput> & { id: string }) => {
      const { error } = await supabase.from("backpack_items").update(patch).eq("id", id);
      if (error) throw error;
    },
    onMutate: ({ id, ...patch }) =>
      patchCache((s) => ({
        ...s,
        backpack: s.backpack.map((it) => (it.id === id ? { ...it, ...patch } : it)),
      })),
    onError: (e) => {
      onSaveError(e);
      refresh();
    },
    onSuccess: refreshGroup,
  });

  const deleteItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("backpack_items").delete().eq("id", id);
      if (error) throw error;
    },
    onMutate: (id) =>
      patchCache((s) => ({ ...s, backpack: s.backpack.filter((it) => it.id !== id) })),
    onError: (e) => {
      onSaveError(e);
      refresh();
    },
    onSuccess: refreshGroup,
  });

  return {
    updateCharacter,
    moveSkillPoint,
    addWeapon,
    updateWeapon,
    deleteWeapon,
    addItem,
    updateItem,
    deleteItem,
  };
}
