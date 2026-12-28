import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];
export type Character = Tables["characters"]["Row"];
export type CharacterSkill = Tables["character_skills"]["Row"];
export type Weapon = Tables["weapons"]["Row"];
export type BackpackItem = Tables["backpack_items"]["Row"];
export type BodyPart = Tables["body_parts"]["Row"];
export type Roll = Tables["rolls"]["Row"];

export type CharacterSheet = {
  character: Character;
  skills: CharacterSkill[];
  weapons: Weapon[];
  backpack: BackpackItem[];
  body: BodyPart[];
};

export const charactersQuery = queryOptions({
  queryKey: ["characters"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("characters")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data;
  },
});

/** Catálogo em ordem alfabética, para as listas de escolha. */
export const catalogQuery = queryOptions({
  queryKey: ["catalog_items", "names"],
  queryFn: async () => {
    const { data, error } = await supabase.from("catalog_items").select("*").order("name");
    if (error) throw error;
    return data;
  },
});

export const sheetQueryKey = (id: string) => ["sheet", id] as const;

export const sheetQuery = (id: string) =>
  queryOptions({
    queryKey: sheetQueryKey(id),
    queryFn: async (): Promise<CharacterSheet | null> => {
      const [character, skills, weapons, backpack, body] = await Promise.all([
        supabase.from("characters").select("*").eq("id", id).maybeSingle(),
        supabase.from("character_skills").select("*").eq("character_id", id),
        supabase
          .from("weapons")
          .select("*")
          .eq("character_id", id)
          .order("created_at", { ascending: true }),
        supabase
          .from("backpack_items")
          .select("*")
          .eq("character_id", id)
          .order("created_at", { ascending: true }),
        supabase.from("body_parts").select("*").eq("character_id", id),
      ]);
      for (const r of [character, skills, weapons, backpack, body]) if (r.error) throw r.error;
      if (!character.data) return null;
      return {
        character: character.data,
        skills: skills.data ?? [],
        weapons: weapons.data ?? [],
        backpack: backpack.data ?? [],
        body: body.data ?? [],
      };
    },
  });

export const bodyPartsQuery = (characterId: string) =>
  queryOptions({
    queryKey: ["body_parts", characterId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("body_parts")
        .select("*")
        .eq("character_id", characterId);
      if (error) throw error;
      return data ?? [];
    },
  });

export type GroupData = {
  characters: Character[];
  skills: CharacterSkill[];
  body: BodyPart[];
  weapons: Weapon[];
  backpack: BackpackItem[];
};
export type CombatGroupData = Omit<GroupData, "body"> & { body?: BodyPart[] };

/** Todos os personagens com skills e corpo — para o painel do mestre. */
export const groupQuery = queryOptions({
  queryKey: ["group"],
  queryFn: async (): Promise<GroupData> => {
    const [characters, skills, body, weapons, backpack] = await Promise.all([
      supabase.from("characters").select("*").order("created_at", { ascending: true }),
      supabase.from("character_skills").select("*"),
      supabase.from("body_parts").select("*"),
      supabase.from("weapons").select("*").order("created_at", { ascending: true }),
      supabase.from("backpack_items").select("*"),
    ]);
    for (const r of [characters, skills, body, weapons, backpack]) if (r.error) throw r.error;
    return {
      characters: characters.data ?? [],
      skills: skills.data ?? [],
      body: body.data ?? [],
      weapons: weapons.data ?? [],
      backpack: backpack.data ?? [],
    };
  },
});

export const combatGroupQuery = queryOptions({
  queryKey: ["combat_group"],
  queryFn: async (): Promise<CombatGroupData> => {
    const [characters, skills, body, weapons, backpack] = await Promise.all([
      supabase.from("characters").select("*").order("created_at", { ascending: true }),
      supabase.from("character_skills").select("*"),
      supabase.from("body_parts").select("*"),
      supabase.from("weapons").select("*").order("created_at", { ascending: true }),
      supabase.from("backpack_items").select("*"),
    ]);
    for (const result of [characters, skills, body, weapons, backpack]) {
      if (result.error) throw result.error;
    }
    return {
      characters: characters.data ?? [],
      skills: skills.data ?? [],
      body: body.data ?? [],
      weapons: weapons.data ?? [],
      backpack: backpack.data ?? [],
    };
  },
});

export const rollsQuery = queryOptions({
  queryKey: ["rolls"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("rolls")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(40);
    if (error) throw error;
    return data;
  },
});

export const publicRollsQuery = queryOptions({
  queryKey: ["public_rolls"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("rolls")
      .select("*")
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(40);
    if (error) throw error;
    return data;
  },
});

export const gmNotesQuery = queryOptions({
  queryKey: ["gm_notes"],
  queryFn: async () => {
    const { data, error } = await supabase.from("gm_notes").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data?.content ?? "";
  },
});

export type Monster = Tables["monsters"]["Row"];
export type Combatant = Tables["combatants"]["Row"];
export type CombatState = Tables["combat_state"]["Row"];

export const monstersQuery = queryOptions({
  queryKey: ["monsters"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("monsters")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data;
  },
});

export type CombatData = { state: CombatState; combatants: Combatant[] };

export const EMPTY_COMBAT_STATE: CombatState = {
  id: 1,
  active: false,
  round: 1,
  current_combatant_id: null,
  active_turn_actions: {},
  updated_at: "",
};

export const combatQuery = queryOptions({
  queryKey: ["combat"],
  queryFn: async (): Promise<CombatData> => {
    const [state, combatants] = await Promise.all([
      supabase.from("combat_state").select("*").eq("id", 1).maybeSingle(),
      supabase.from("combatants").select("*").order("created_at", { ascending: true }),
    ]);
    if (state.error) throw state.error;
    if (combatants.error) throw combatants.error;
    return { state: state.data ?? EMPTY_COMBAT_STATE, combatants: combatants.data ?? [] };
  },
});

export type BattleMap = Tables["battle_map"]["Row"];
export type BattleMapItem = Tables["battle_map_items"]["Row"];
export type MapClueFind = Tables["map_clue_finds"]["Row"];
export type CombatEvent = Tables["combat_events"]["Row"];

export const EMPTY_MAP: BattleMap = {
  id: 1,
  cols: 16,
  rows: 12,
  background_url: "",
  theater_background_url: "",
  terrain: {},
  tile_images: {},
  fog: {},
  gm_tile_notes: {},
  clue_points: {},
  updated_at: "",
};

export const battleMapQuery = queryOptions({
  queryKey: ["battle_map"],
  queryFn: async (): Promise<BattleMap> => {
    const { data, error } = await supabase.from("battle_map").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data ?? EMPTY_MAP;
  },
});

export const battleMapItemsQuery = queryOptions({
  queryKey: ["battle_map_items"],
  queryFn: async (): Promise<BattleMapItem[]> => {
    const { data, error } = await supabase
      .from("battle_map_items")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
});

export const clueFindsQuery = queryOptions({
  queryKey: ["map_clue_finds"],
  queryFn: async (): Promise<MapClueFind[]> => {
    const { data, error } = await supabase
      .from("map_clue_finds")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
});

export const combatEventsQuery = queryOptions({
  queryKey: ["combat_events"],
  queryFn: async (): Promise<CombatEvent[]> => {
    const { data, error } = await supabase
      .from("combat_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30);
    if (error) throw error;
    return data ?? [];
  },
});

export type Message = Tables["messages"]["Row"];
export type PhoneContact = Tables["phone_contacts"]["Row"];
export type PhoneClue = Tables["phone_clues"]["Row"];
export type PhonePhoto = Tables["phone_gallery"]["Row"];

export const messagesQuery = queryOptions({
  queryKey: ["messages"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) throw error;
    return data.reverse();
  },
});

export const phoneContactsQuery = queryOptions({
  queryKey: ["phone_contacts"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("phone_contacts")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data;
  },
});

export const phoneCluesQuery = queryOptions({
  queryKey: ["phone_clues"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("phone_clues")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const phoneGalleryQuery = queryOptions({
  queryKey: ["phone_gallery"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("phone_gallery")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export type MapLayout = Tables["map_layouts"]["Row"];
export type WhisperPreset = Tables["whisper_presets"]["Row"];
export type SanityWhisper = Tables["sanity_whispers"]["Row"];
export type RegionalMap = Tables["regional_maps"]["Row"];
export type RegionalMapPin = Tables["regional_map_pins"]["Row"];

export const whisperPresetsQuery = (skillKey?: string) =>
  queryOptions({
    queryKey: skillKey ? ["whisper_presets", skillKey] : ["whisper_presets"],
    queryFn: async () => {
      let query = supabase
        .from("whisper_presets")
        .select("*")
        .order("created_at", { ascending: false });
      if (skillKey) {
        query = query.eq("skill_key", skillKey);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });

export const mapLayoutsQuery = queryOptions({
  queryKey: ["map_layouts"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("map_layouts")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data;
  },
});

export const regionalMapsQuery = queryOptions({
  queryKey: ["regional_maps"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("regional_maps")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
});

export const activeRegionalMapQuery = queryOptions({
  queryKey: ["regional_maps", "active"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("regional_maps")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
});

export const regionalMapPinsQuery = (mapId?: string | null, isMaster: boolean = false) =>
  queryOptions({
    queryKey: ["regional_map_pins", mapId ?? "all", isMaster ? "master" : "player"],
    queryFn: async () => {
      if (isMaster) {
        let query = supabase.from("regional_map_pins").select("*");
        if (mapId) query = query.eq("map_id", mapId);
        const { data, error } = await query.order("created_at", { ascending: true });
        if (error) throw error;
        return data ?? [];
      }

      let query = supabase
        .from("regional_map_pins")
        .select(
          "id,map_id,name,photo_url,description,x_percent,y_percent,is_revealed,linked_battle_layout_id,created_at",
        )
        .eq("is_revealed", true);
      if (mapId) query = query.eq("map_id", mapId);
      const { data, error } = await query.order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((pin) => ({ ...pin, secret_gm_notes: "" }));
    },
  });
