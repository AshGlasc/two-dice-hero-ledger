export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          audio_settings: NonNullable<Json>
          danger_clock: Json | null
          difficulty_modifiers: NonNullable<Json>
          discord_webhook: string
          eye_level: number
          fungus_unlocked: boolean
          id: number
          master_user_id: string | null
          music_tracks: NonNullable<Json>
          scene_card: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audio_settings?: NonNullable<Json>
          danger_clock?: Json | null
          difficulty_modifiers?: NonNullable<Json>
          discord_webhook?: string
          eye_level?: number
          fungus_unlocked?: boolean
          id?: number
          master_user_id?: string | null
          music_tracks?: NonNullable<Json>
          scene_card?: Json | null
          updated_at?: string
        }
        Update: {
          audio_settings?: NonNullable<Json>
          danger_clock?: Json | null
          difficulty_modifiers?: NonNullable<Json>
          discord_webhook?: string
          eye_level?: number
          fungus_unlocked?: boolean
          id?: number
          master_user_id?: string | null
          music_tracks?: NonNullable<Json>
          scene_card?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      backpack_items: {
        Row: {
          analysis: number
          armor_part: string
          armor_reduction: number
          catalog_item_id: string | null
          category: string
          character_id: string
          created_at: string
          document_id: string | null
          document_seen: boolean
          equipped: boolean
          hand_slot: string
          heal_hp: number
          heal_sanity: number
          id: string
          image_url: string
          mod_key: string
          name: string
          notes: string
          quantity: number
          restore_energy: number
          skill_bonuses: NonNullable<Json>
          survival_tag: string
          tainted: boolean
          fungal: boolean
          temp_shield: number
        }
        ComputedFields: never
        Insert: {
          analysis?: number
          armor_part?: string
          armor_reduction?: number
          catalog_item_id?: string | null
          category?: string
          character_id: string
          created_at?: string
          document_id?: string | null
          document_seen?: boolean
          equipped?: boolean
          hand_slot?: string
          heal_hp?: number
          heal_sanity?: number
          id?: string
          image_url?: string
          mod_key?: string
          name: string
          notes?: string
          quantity?: number
          restore_energy?: number
          skill_bonuses?: NonNullable<Json>
          survival_tag?: string
          tainted?: boolean
          fungal?: boolean
          temp_shield?: number
        }
        Update: {
          analysis?: number
          armor_part?: string
          armor_reduction?: number
          catalog_item_id?: string | null
          category?: string
          character_id?: string
          created_at?: string
          document_id?: string | null
          document_seen?: boolean
          equipped?: boolean
          hand_slot?: string
          heal_hp?: number
          heal_sanity?: number
          id?: string
          image_url?: string
          mod_key?: string
          name?: string
          notes?: string
          quantity?: number
          restore_energy?: number
          skill_bonuses?: NonNullable<Json>
          survival_tag?: string
          tainted?: boolean
          fungal?: boolean
          temp_shield?: number
        }
        Relationships: [
          {
            foreignKeyName: "backpack_items_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "backpack_items_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "backpack_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_map: {
        Row: {
          background_url: string
          clue_points: NonNullable<Json>
          cols: number
          fog: NonNullable<Json>
          gm_tile_notes: Json | null
          id: number
          rows: number
          terrain: NonNullable<Json>
          theater_background_url: string
          tile_images: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          background_url?: string
          clue_points?: NonNullable<Json>
          cols?: number
          fog?: NonNullable<Json>
          gm_tile_notes?: Json | null
          id?: number
          rows?: number
          terrain?: NonNullable<Json>
          theater_background_url?: string
          tile_images?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          background_url?: string
          clue_points?: NonNullable<Json>
          cols?: number
          fog?: NonNullable<Json>
          gm_tile_notes?: Json | null
          id?: number
          rows?: number
          terrain?: NonNullable<Json>
          theater_background_url?: string
          tile_images?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      battle_map_items: {
        Row: {
          catalog_item_id: string | null
          chest_items: NonNullable<Json>
          collectible: boolean
          collection_difficulty: number | null
          collection_skill_key: string | null
          created_at: string
          hand_slot: string
          icon: string
          id: string
          image_url: string
          is_chest: boolean
          movable: boolean
          name: string
          weapon_id: string | null
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          chest_items?: NonNullable<Json>
          collectible?: boolean
          collection_difficulty?: number | null
          collection_skill_key?: string | null
          created_at?: string
          hand_slot?: string
          icon?: string
          id?: string
          image_url?: string
          is_chest?: boolean
          movable?: boolean
          name: string
          weapon_id?: string | null
          x: number
          y: number
        }
        Update: {
          catalog_item_id?: string | null
          chest_items?: NonNullable<Json>
          collectible?: boolean
          collection_difficulty?: number | null
          collection_skill_key?: string | null
          created_at?: string
          hand_slot?: string
          icon?: string
          id?: string
          image_url?: string
          is_chest?: boolean
          movable?: boolean
          name?: string
          weapon_id?: string | null
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "battle_map_items_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_map_items_weapon_id_fkey"
            columns: ["weapon_id"]
            isOneToOne: false
            referencedRelation: "weapons"
            referencedColumns: ["id"]
          },
        ]
      }
      body_parts: {
        Row: {
          character_id: string
          id: string
          part_key: string
          state: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          character_id: string
          id?: string
          part_key: string
          state?: number
          updated_at?: string
        }
        Update: {
          character_id?: string
          id?: string
          part_key?: string
          state?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "body_parts_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_items: {
        Row: {
          lore_level: string
          ammo: string | null
          armor_part: string
          armor_reduction: number
          category: string
          created_at: string
          damage: string | null
          description: string
          document_id: string | null
          hand_slot: string
          heal_hp: number | null
          heal_sanity: number | null
          id: string
          image_url: string
          interaction_difficulty: number | null
          interaction_skill_key: string | null
          is_movable: boolean
          mod_key: string
          name: string
          range: number | null
          requires_roll_to_interact: boolean
          restore_energy: number
          skill_bonuses: NonNullable<Json>
          skill_key: string | null
          survival_tag: string
          taint_chance: number
          fungal: boolean
          temp_shield: number | null
          traits: string[]
          uses_max: number | null
        }
        ComputedFields: never
        Insert: {
          lore_level?: string
          ammo?: string | null
          armor_part?: string
          armor_reduction?: number
          category?: string
          created_at?: string
          damage?: string | null
          description?: string
          document_id?: string | null
          hand_slot?: string
          heal_hp?: number | null
          heal_sanity?: number | null
          id?: string
          image_url?: string
          interaction_difficulty?: number | null
          interaction_skill_key?: string | null
          is_movable?: boolean
          mod_key?: string
          name: string
          range?: number | null
          requires_roll_to_interact?: boolean
          restore_energy?: number
          skill_bonuses?: NonNullable<Json>
          skill_key?: string | null
          survival_tag?: string
          taint_chance?: number
          fungal?: boolean
          temp_shield?: number | null
          traits?: string[]
          uses_max?: number | null
        }
        Update: {
          lore_level?: string
          ammo?: string | null
          armor_part?: string
          armor_reduction?: number
          category?: string
          created_at?: string
          damage?: string | null
          description?: string
          document_id?: string | null
          hand_slot?: string
          heal_hp?: number | null
          heal_sanity?: number | null
          id?: string
          image_url?: string
          interaction_difficulty?: number | null
          interaction_skill_key?: string | null
          is_movable?: boolean
          mod_key?: string
          name?: string
          range?: number | null
          requires_roll_to_interact?: boolean
          restore_energy?: number
          skill_bonuses?: NonNullable<Json>
          skill_key?: string | null
          survival_tag?: string
          taint_chance?: number
          fungal?: boolean
          temp_shield?: number | null
          traits?: string[]
          uses_max?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "catalog_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      character_pins: {
        Row: {
          character_id: string
          pin_hash: string
          pin_salt: string
        }
        ComputedFields: never
        Insert: {
          character_id: string
          pin_hash: string
          pin_salt: string
        }
        Update: {
          character_id?: string
          pin_hash?: string
          pin_salt?: string
        }
        Relationships: []
      }
      scene_closes: {
        Row: {
          id: number
          rows: Json
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id: number
          rows?: Json
          created_at?: string
        }
        Update: {
          id?: number
          rows?: Json
          created_at?: string
        }
        Relationships: []
      }
      xp_events: {
        Row: {
          id: string
          character_id: string
          kind: string
          ref: string
          label: string
          closed_scene: number | null
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          character_id: string
          kind: string
          ref: string
          label?: string
          closed_scene?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          character_id?: string
          kind?: string
          ref?: string
          label?: string
          closed_scene?: number | null
          created_at?: string
        }
        Relationships: []
      }
      character_secrets: {
        Row: {
          id: string
          character_id: string
          body: string
          done: boolean
          created_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          character_id: string
          body?: string
          done?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          character_id?: string
          body?: string
          done?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_secrets_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: true
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      character_skills: {
        Row: {
          bonus: number
          character_id: string
          id: string
          skill_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bonus?: number
          character_id: string
          id?: string
          skill_key: string
          updated_at?: string
        }
        Update: {
          bonus?: number
          character_id?: string
          id?: string
          skill_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_skills_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      characters: {
        Row: {
          xp: number
          known_items: Json
          auth_user_id: string | null
          avatar_url: string
          companion_id: string | null
          classes: string[]
          concept: string
          conforto: string | null
          created_at: string
          died_at: string | null
          energia_atual: number
          energia_maxima: number
          fisico: number
          fungus: string
          fungus_perks: string[]
          talents: string[]
          hunger_state: string | null
          id: string
          infection: number
          inventory_size: number
          intelecto: number
          level: number
          marks: number
          money: number
          motor: number
          name: string
          notes: string
          owner_id: string | null
          pin_hash: string
          pin_salt: string
          player_name: string
          psique: number
          sanity_current: number
          sanity_max: number
          scars: string[]
          sides: NonNullable<Json>
          skill_points: number
          thirst_state: string | null
          updated_at: string
          vicio: string | null
        }
        ComputedFields: never
        Insert: {
          xp?: number
          known_items?: Json
          auth_user_id?: string | null
          avatar_url?: string
          companion_id?: string | null
          classes?: string[]
          concept?: string
          conforto?: string | null
          created_at?: string
          died_at?: string | null
          energia_atual?: number
          energia_maxima?: number
          fisico?: number
          fungus?: string
          fungus_perks?: string[]
          talents?: string[]
          hunger_state?: string | null
          id?: string
          infection?: number
          inventory_size?: number
          intelecto?: number
          level?: number
          marks?: number
          money?: number
          motor?: number
          name: string
          notes?: string
          owner_id?: string | null
          pin_hash?: string
          pin_salt?: string
          player_name?: string
          psique?: number
          sanity_current?: number
          sanity_max?: number
          scars?: string[]
          sides?: NonNullable<Json>
          skill_points?: number
          thirst_state?: string | null
          updated_at?: string
          vicio?: string | null
        }
        Update: {
          xp?: number
          known_items?: Json
          auth_user_id?: string | null
          avatar_url?: string
          companion_id?: string | null
          classes?: string[]
          concept?: string
          conforto?: string | null
          created_at?: string
          died_at?: string | null
          energia_atual?: number
          energia_maxima?: number
          fisico?: number
          fungus?: string
          fungus_perks?: string[]
          talents?: string[]
          hunger_state?: string | null
          id?: string
          infection?: number
          inventory_size?: number
          intelecto?: number
          level?: number
          marks?: number
          money?: number
          motor?: number
          name?: string
          notes?: string
          owner_id?: string | null
          pin_hash?: string
          pin_salt?: string
          player_name?: string
          psique?: number
          sanity_current?: number
          sanity_max?: number
          scars?: string[]
          sides?: NonNullable<Json>
          skill_points?: number
          thirst_state?: string | null
          updated_at?: string
          vicio?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "characters_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "monsters"
            referencedColumns: ["id"]
          },
        ]
      }
      combat_events: {
        Row: {
          character_id: string | null
          character_name: string
          created_at: string
          description: string
          id: string
        }
        ComputedFields: never
        Insert: {
          character_id?: string | null
          character_name: string
          created_at?: string
          description: string
          id?: string
        }
        Update: {
          character_id?: string | null
          character_name?: string
          created_at?: string
          description?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "combat_events_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      combat_state: {
        Row: {
          active: boolean
          active_turn_actions: Json | null
          current_combatant_id: string | null
          id: number
          round: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          active_turn_actions?: Json | null
          current_combatant_id?: string | null
          id?: number
          round?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          active_turn_actions?: Json | null
          current_combatant_id?: string | null
          id?: number
          round?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "combat_state_current_combatant_id_fkey"
            columns: ["current_combatant_id"]
            isOneToOne: false
            referencedRelation: "combatants"
            referencedColumns: ["id"]
          },
        ]
      }
      combatants: {
        Row: {
          attack_bonus: number
          character_id: string | null
          condition_durations: NonNullable<Json>
          conditions: string[]
          controller_id: string | null
          created_at: string
          custom_conditions: Json | null
          defending: boolean
          defense: number | null
          downed: Json | null
          hp_current: number | null
          hp_max: number | null
          id: string
          initiative: number | null
          initiative_bonus: number
          kind: string
          loot: Json | null
          monster_id: string | null
          moved_round: number | null
          moved_steps: number
          name: string
          pos_x: number | null
          pos_y: number | null
          revealed: boolean
          shell_used: boolean
          temporary_shield: number
          wounds: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          attack_bonus?: number
          character_id?: string | null
          condition_durations?: NonNullable<Json>
          conditions?: string[]
          controller_id?: string | null
          created_at?: string
          custom_conditions?: Json | null
          defending?: boolean
          defense?: number | null
          downed?: Json | null
          hp_current?: number | null
          hp_max?: number | null
          id?: string
          initiative?: number | null
          initiative_bonus?: number
          kind: string
          loot?: Json | null
          monster_id?: string | null
          moved_round?: number | null
          moved_steps?: number
          name: string
          pos_x?: number | null
          pos_y?: number | null
          revealed?: boolean
          shell_used?: boolean
          temporary_shield?: number
          wounds?: NonNullable<Json>
        }
        Update: {
          attack_bonus?: number
          character_id?: string | null
          condition_durations?: NonNullable<Json>
          conditions?: string[]
          controller_id?: string | null
          created_at?: string
          custom_conditions?: Json | null
          defending?: boolean
          defense?: number | null
          downed?: Json | null
          hp_current?: number | null
          hp_max?: number | null
          id?: string
          initiative?: number | null
          initiative_bonus?: number
          kind?: string
          loot?: Json | null
          monster_id?: string | null
          moved_round?: number | null
          moved_steps?: number
          name?: string
          pos_x?: number | null
          pos_y?: number | null
          revealed?: boolean
          shell_used?: boolean
          temporary_shield?: number
          wounds?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "combatants_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "combatants_controller_id_fkey"
            columns: ["controller_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "combatants_monster_id_fkey"
            columns: ["monster_id"]
            isOneToOne: false
            referencedRelation: "monsters"
            referencedColumns: ["id"]
          },
        ]
      }
      dilemma_votes: {
        Row: {
          character_id: string
          created_at: string
          dilemma_id: string
          id: string
          option_id: string
        }
        ComputedFields: never
        Insert: {
          character_id: string
          created_at?: string
          dilemma_id: string
          id?: string
          option_id: string
        }
        Update: {
          character_id?: string
          created_at?: string
          dilemma_id?: string
          id?: string
          option_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dilemma_votes_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dilemma_votes_dilemma_id_fkey"
            columns: ["dilemma_id"]
            isOneToOne: false
            referencedRelation: "dilemmas"
            referencedColumns: ["id"]
          },
        ]
      }
      dilemmas: {
        Row: {
          character_id: string | null
          chosen_option: string | null
          created_at: string
          id: string
          item_status: string
          item_to: string | null
          options: NonNullable<Json>
          outcomes: NonNullable<Json>
          price_done: boolean
          resolved_at: string | null
          result: Json | null
          situation: string
          status: string
        }
        ComputedFields: never
        Insert: {
          character_id?: string | null
          chosen_option?: string | null
          created_at?: string
          id?: string
          item_status?: string
          item_to?: string | null
          options?: NonNullable<Json>
          outcomes?: NonNullable<Json>
          price_done?: boolean
          resolved_at?: string | null
          result?: Json | null
          situation: string
          status?: string
        }
        Update: {
          character_id?: string | null
          chosen_option?: string | null
          created_at?: string
          id?: string
          item_status?: string
          item_to?: string | null
          options?: NonNullable<Json>
          outcomes?: NonNullable<Json>
          price_done?: boolean
          resolved_at?: string | null
          result?: Json | null
          situation?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "dilemmas_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dilemmas_item_to_fkey"
            columns: ["item_to"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          body: string
          created_at: string
          id: string
          image_url: string
          link: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          image_url?: string
          link?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          image_url?: string
          link?: string
        }
        Relationships: []
      }
      gm_notes: {
        Row: {
          content: string
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          id?: number
          updated_at?: string
        }
        Update: {
          content?: string
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      group_base: {
        Row: {
          healed: NonNullable<Json>
          id: number
          log: NonNullable<Json>
          money: number
          stash: NonNullable<Json>
          updated_at: string
          version: number
        }
        Insert: {
          healed?: NonNullable<Json>
          id?: number
          log?: NonNullable<Json>
          money?: number
          stash?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Update: {
          healed?: NonNullable<Json>
          id?: number
          log?: NonNullable<Json>
          money?: number
          stash?: NonNullable<Json>
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      map_clue_finds: {
        Row: {
          character_id: string
          clue_id: string
          created_at: string
          found: boolean
          id: string
        }
        ComputedFields: never
        Insert: {
          character_id: string
          clue_id: string
          created_at?: string
          found?: boolean
          id?: string
        }
        Update: {
          character_id?: string
          clue_id?: string
          created_at?: string
          found?: boolean
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_clue_finds_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      map_layouts: {
        Row: {
          background_url: string
          clue_points: NonNullable<Json>
          cols: number
          created_at: string
          fog: NonNullable<Json>
          id: string
          items: NonNullable<Json>
          name: string
          rows: number
          scene: Json | null
          terrain: NonNullable<Json>
          tile_images: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          background_url?: string
          clue_points?: NonNullable<Json>
          cols?: number
          created_at?: string
          fog?: NonNullable<Json>
          id?: string
          items?: NonNullable<Json>
          name: string
          rows?: number
          scene?: Json | null
          terrain?: NonNullable<Json>
          tile_images?: NonNullable<Json>
        }
        Update: {
          background_url?: string
          clue_points?: NonNullable<Json>
          cols?: number
          created_at?: string
          fog?: NonNullable<Json>
          id?: string
          items?: NonNullable<Json>
          name?: string
          rows?: number
          scene?: Json | null
          terrain?: NonNullable<Json>
          tile_images?: NonNullable<Json>
        }
        Relationships: []
      }
      messages: {
        Row: {
          amount: number | null
          body: string
          contact_id: string | null
          created_at: string
          from_character_id: string | null
          from_name: string
          id: string
          kind: string
          to_character_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          body?: string
          contact_id?: string | null
          created_at?: string
          from_character_id?: string | null
          from_name?: string
          id?: string
          kind?: string
          to_character_id?: string | null
        }
        Update: {
          amount?: number | null
          body?: string
          contact_id?: string | null
          created_at?: string
          from_character_id?: string | null
          from_name?: string
          id?: string
          kind?: string
          to_character_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "phone_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_from_character_id_fkey"
            columns: ["from_character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_to_character_id_fkey"
            columns: ["to_character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      monsters: {
        Row: {
          boss: boolean
          abilities: string
          armor_arms: number
          armor_head: number
          armor_legs: number
          armor_torso: number
          attack_bonus: number
          attacks: string
          avatar_url: string
          body_parts: string[]
          body_type: string
          created_at: string
          defense: number
          description: string
          fisico: number
          former_life: string
          hp_max: number
          id: string
          initiative_bonus: number
          intelecto: number
          loot: NonNullable<Json>
          money: number
          motor: number
          name: string
          nature: string
          psique: number
          side: string
          side_open: boolean
          traits: string[]
        }
        ComputedFields: never
        Insert: {
          boss?: boolean
          abilities?: string
          armor_arms?: number
          armor_head?: number
          armor_legs?: number
          armor_torso?: number
          attack_bonus?: number
          attacks?: string
          avatar_url?: string
          body_parts?: string[]
          body_type?: string
          created_at?: string
          defense?: number
          description?: string
          fisico?: number
          former_life?: string
          hp_max?: number
          id?: string
          initiative_bonus?: number
          intelecto?: number
          loot?: NonNullable<Json>
          money?: number
          motor?: number
          name: string
          nature?: string
          psique?: number
          side?: string
          side_open?: boolean
          traits?: string[]
        }
        Update: {
          boss?: boolean
          abilities?: string
          armor_arms?: number
          armor_head?: number
          armor_legs?: number
          armor_torso?: number
          attack_bonus?: number
          attacks?: string
          avatar_url?: string
          body_parts?: string[]
          body_type?: string
          created_at?: string
          defense?: number
          description?: string
          fisico?: number
          former_life?: string
          hp_max?: number
          id?: string
          initiative_bonus?: number
          intelecto?: number
          loot?: NonNullable<Json>
          money?: number
          motor?: number
          name?: string
          nature?: string
          psique?: number
          side?: string
          side_open?: boolean
          traits?: string[]
        }
        Relationships: []
      }
      phone_clues: {
        Row: {
          body: string
          category: string
          created_at: string
          headline: string
          id: string
          image_url: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          category?: string
          created_at?: string
          headline: string
          id?: string
          image_url?: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          headline?: string
          id?: string
          image_url?: string
        }
        Relationships: []
      }
      phone_contacts: {
        Row: {
          created_at: string
          id: string
          name: string
          target_character_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          target_character_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          target_character_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phone_contacts_target_character_id_fkey"
            columns: ["target_character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_gallery: {
        Row: {
          caption: string
          character_id: string | null
          created_at: string
          id: string
          image_url: string
        }
        ComputedFields: never
        Insert: {
          caption?: string
          character_id?: string | null
          created_at?: string
          id?: string
          image_url: string
        }
        Update: {
          caption?: string
          character_id?: string | null
          created_at?: string
          id?: string
          image_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "phone_gallery_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      pin_attempts: {
        Row: {
          fails: number
          key: string
          since: string
        }
        ComputedFields: never
        Insert: {
          fails?: number
          key: string
          since?: string
        }
        Update: {
          fails?: number
          key?: string
          since?: string
        }
        Relationships: []
      }
      regional_map_pins: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_revealed: boolean | null
          linked_battle_layout_id: number | null
          map_id: string | null
          name: string
          photo_url: string | null
          secret_gm_notes: string | null
          x_percent: number
          y_percent: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_revealed?: boolean | null
          linked_battle_layout_id?: number | null
          map_id?: string | null
          name: string
          photo_url?: string | null
          secret_gm_notes?: string | null
          x_percent: number
          y_percent: number
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_revealed?: boolean | null
          linked_battle_layout_id?: number | null
          map_id?: string | null
          name?: string
          photo_url?: string | null
          secret_gm_notes?: string | null
          x_percent?: number
          y_percent?: number
        }
        Relationships: [
          {
            foreignKeyName: "regional_map_pins_map_id_fkey"
            columns: ["map_id"]
            isOneToOne: false
            referencedRelation: "regional_maps"
            referencedColumns: ["id"]
          },
        ]
      }
      regional_maps: {
        Row: {
          created_at: string | null
          id: string
          image_url: string
          is_active: boolean | null
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          image_url: string
          is_active?: boolean | null
          name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          image_url?: string
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      rolls: {
        Row: {
          skill_key: string | null
          character_id: string | null
          character_name: string
          created_at: string
          die1: number
          die2: number
          difficulty: number | null
          hidden: boolean
          id: string
          label: string
          modifier: number
          outcome: string
          total: number
        }
        ComputedFields: never
        Insert: {
          skill_key?: string | null
          character_id?: string | null
          character_name?: string
          created_at?: string
          die1: number
          die2: number
          difficulty?: number | null
          hidden?: boolean
          id?: string
          label: string
          modifier?: number
          outcome: string
          total: number
        }
        Update: {
          skill_key?: string | null
          character_id?: string | null
          character_name?: string
          created_at?: string
          die1?: number
          die2?: number
          difficulty?: number | null
          hidden?: boolean
          id?: string
          label?: string
          modifier?: number
          outcome?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "rolls_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      sanity_whispers: {
        Row: {
          character_id: string
          created_at: string
          id: string
          message: string
          skill_key: string | null
          skill_name: string | null
        }
        ComputedFields: never
        Insert: {
          character_id: string
          created_at?: string
          id?: string
          message: string
          skill_key?: string | null
          skill_name?: string | null
        }
        Update: {
          character_id?: string
          created_at?: string
          id?: string
          message?: string
          skill_key?: string | null
          skill_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sanity_whispers_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weapons: {
        Row: {
          ammo: string
          character_id: string
          created_at: string
          damage: string
          hand_slot: string
          id: string
          image_url: string
          mods: string[]
          name: string
          notes: string
          range: number
          skill_key: string
          traits: string[]
          uses_current: number
          uses_max: number
          weapon_type: string
        }
        ComputedFields: never
        Insert: {
          ammo?: string
          character_id: string
          created_at?: string
          damage?: string
          hand_slot?: string
          id?: string
          image_url?: string
          mods?: string[]
          name: string
          notes?: string
          range?: number
          skill_key?: string
          traits?: string[]
          uses_current?: number
          uses_max?: number
          weapon_type?: string
        }
        Update: {
          ammo?: string
          character_id?: string
          created_at?: string
          damage?: string
          hand_slot?: string
          id?: string
          image_url?: string
          mods?: string[]
          name?: string
          notes?: string
          range?: number
          skill_key?: string
          traits?: string[]
          uses_current?: number
          uses_max?: number
          weapon_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "weapons_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
        ]
      }
      whisper_presets: {
        Row: {
          created_at: string
          id: string
          message: string
          skill_key: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          skill_key: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          skill_key?: string
          title?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      close_scene: {
        Args: {
          _scene: number
          _events: string[]
          _rows: Json
          _level_base: number
          _level_step: number
          _points: number
        }
        Returns: undefined
      }
      note_scene_action: {
        Args: { _character: string; _ref: string; _label: string }
        Returns: undefined
      }
      add_side: {
        Args: { _delta: number; _side: string; _sides: Json }
        Returns: Json
      }
      answer_dilemma: {
        Args: { _character: string; _dilemma: string; _option: string }
        Returns: undefined
      }
      apply_dilemma: {
        Args: {
          _dilemma: string
          _item_to: string
          _option: string
          _recipients: string[]
        }
        Returns: undefined
      }
      can_edit_character: { Args: { _character_id: string }; Returns: boolean }
      can_edit_combatant: { Args: { _character_id: string }; Returns: boolean }
      change_side: {
        Args: { _character: string; _delta: number; _side: string }
        Returns: undefined
      }
      close_dilemma: {
        Args: { _dilemma: string; _item_to?: string; _option: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mount_scene: {
        Args: {
          _dilemmas: Json
          _items: Json
          _map: Json
          _moves: Json
          _npcs: Json
          _weapon_moves: Json
        }
        Returns: undefined
      }
      take_pin_attempt: {
        Args: { _key: string; _max: number; _minutes: number }
        Returns: boolean
      }
      transfer_money: {
        Args: { _amount: number; _from: string; _note?: string; _to: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "master" | "player"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["master", "player"],
    },
  },
} as const
