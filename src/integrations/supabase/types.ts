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
          audio_settings: Json
          difficulty_modifiers: Json
          discord_webhook: string
          eye_level: number
          fungus_unlocked: boolean
          id: number
          music_tracks: Json
          updated_at: string
        }
        Insert: {
          audio_settings?: Json
          difficulty_modifiers?: Json
          discord_webhook?: string
          eye_level?: number
          fungus_unlocked?: boolean
          id?: number
          music_tracks?: Json
          updated_at?: string
        }
        Update: {
          audio_settings?: Json
          difficulty_modifiers?: Json
          discord_webhook?: string
          eye_level?: number
          fungus_unlocked?: boolean
          id?: number
          music_tracks?: Json
          updated_at?: string
        }
        Relationships: []
      }
      backpack_items: {
        Row: {
          tainted: boolean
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
          skill_bonuses: Json
          survival_tag: string
          temp_shield: number
        }
        Insert: {
          tainted?: boolean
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
          skill_bonuses?: Json
          survival_tag?: string
          temp_shield?: number
        }
        Update: {
          tainted?: boolean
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
          skill_bonuses?: Json
          survival_tag?: string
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
        ]
      }
      battle_map: {
        Row: {
          background_url: string
          clue_points: Json
          cols: number
          fog: Json
          gm_tile_notes: Json | null
          id: number
          rows: number
          terrain: Json
          theater_background_url: string
          tile_images: Json
          updated_at: string
        }
        Insert: {
          background_url?: string
          clue_points?: Json
          cols?: number
          fog?: Json
          gm_tile_notes?: Json | null
          id?: number
          rows?: number
          terrain?: Json
          theater_background_url?: string
          tile_images?: Json
          updated_at?: string
        }
        Update: {
          background_url?: string
          clue_points?: Json
          cols?: number
          fog?: Json
          gm_tile_notes?: Json | null
          id?: number
          rows?: number
          terrain?: Json
          theater_background_url?: string
          tile_images?: Json
          updated_at?: string
        }
        Relationships: []
      }
      battle_map_items: {
        Row: {
          catalog_item_id: string | null
          chest_items: Json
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
        Insert: {
          catalog_item_id?: string | null
          chest_items?: Json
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
          chest_items?: Json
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
          taint_chance: number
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
          skill_bonuses: Json
          skill_key: string | null
          survival_tag: string
          temp_shield: number | null
          traits: string[]
          uses_max: number | null
        }
        Insert: {
          taint_chance?: number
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
          skill_bonuses?: Json
          skill_key?: string | null
          survival_tag?: string
          temp_shield?: number | null
          traits?: string[]
          uses_max?: number | null
        }
        Update: {
          taint_chance?: number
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
          skill_bonuses?: Json
          skill_key?: string | null
          survival_tag?: string
          temp_shield?: number | null
          traits?: string[]
          uses_max?: number | null
        }
        Relationships: []
      }
      character_skills: {
        Row: {
          bonus: number
          character_id: string
          id: string
          skill_key: string
          updated_at: string
        }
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
          fungus: string
          infection: number
          sides: Json
          avatar_url: string
          companion_id: string | null
          concept: string
          conforto: string | null
          created_at: string
          energia_atual: number
          energia_maxima: number
          fisico: number
          hunger_state: string | null
          id: string
          intelecto: number
          level: number
          marks: number
          money: number
          motor: number
          name: string
          notes: string
          pin_hash: string
          pin_salt: string
          player_name: string
          psique: number
          sanity_current: number
          sanity_max: number
          died_at: string | null
          scars: string[]
          skill_points: number
          thirst_state: string | null
          updated_at: string
          vicio: string | null
        }
        Insert: {
          fungus?: string
          infection?: number
          sides?: Json
          avatar_url?: string
          companion_id?: string | null
          concept?: string
          conforto?: string | null
          created_at?: string
          energia_atual?: number
          energia_maxima?: number
          fisico?: number
          hunger_state?: string | null
          id?: string
          intelecto?: number
          level?: number
          marks?: number
          money?: number
          motor?: number
          name: string
          notes?: string
          pin_hash?: string
          pin_salt?: string
          player_name?: string
          psique?: number
          sanity_current?: number
          sanity_max?: number
          died_at?: string | null
          scars?: string[]
          skill_points?: number
          thirst_state?: string | null
          updated_at?: string
          vicio?: string | null
        }
        Update: {
          fungus?: string
          infection?: number
          sides?: Json
          avatar_url?: string
          companion_id?: string | null
          concept?: string
          conforto?: string | null
          created_at?: string
          energia_atual?: number
          energia_maxima?: number
          fisico?: number
          hunger_state?: string | null
          id?: string
          intelecto?: number
          level?: number
          marks?: number
          money?: number
          motor?: number
          name?: string
          notes?: string
          pin_hash?: string
          pin_salt?: string
          player_name?: string
          psique?: number
          sanity_current?: number
          sanity_max?: number
          died_at?: string | null
          scars?: string[]
          skill_points?: number
          thirst_state?: string | null
          updated_at?: string
          vicio?: string | null
        }
        Relationships: []
      }
      combat_events: {
        Row: {
          character_id: string | null
          character_name: string
          created_at: string
          description: string
          id: string
        }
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
          revealed: boolean
          attack_bonus: number
          character_id: string | null
          condition_durations: Json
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
          loot: Json | null
          kind: string
          monster_id: string | null
          moved_round: number | null
          moved_steps: number
          name: string
          pos_x: number | null
          pos_y: number | null
          temporary_shield: number
          wounds: Json
        }
        Insert: {
          revealed?: boolean
          attack_bonus?: number
          character_id?: string | null
          condition_durations?: Json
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
          loot?: Json | null
          kind: string
          monster_id?: string | null
          moved_round?: number | null
          moved_steps?: number
          name: string
          pos_x?: number | null
          pos_y?: number | null
          temporary_shield?: number
          wounds?: Json
        }
        Update: {
          revealed?: boolean
          attack_bonus?: number
          character_id?: string | null
          condition_durations?: Json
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
          loot?: Json | null
          kind?: string
          monster_id?: string | null
          moved_round?: number | null
          moved_steps?: number
          name?: string
          pos_x?: number | null
          pos_y?: number | null
          temporary_shield?: number
          wounds?: Json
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
          options: Json
          outcomes: Json
          price_done: boolean
          resolved_at: string | null
          result: Json | null
          situation: string
          status: string
        }
        Insert: {
          character_id?: string | null
          chosen_option?: string | null
          created_at?: string
          id?: string
          item_status?: string
          item_to?: string | null
          options?: Json
          outcomes?: Json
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
          options?: Json
          outcomes?: Json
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
      map_clue_finds: {
        Row: {
          character_id: string
          clue_id: string
          created_at: string
          found: boolean
          id: string
        }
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
          clue_points: Json
          cols: number
          created_at: string
          fog: Json
          id: string
          items: Json
          name: string
          rows: number
          terrain: Json
          tile_images: Json
        }
        Insert: {
          background_url?: string
          clue_points?: Json
          cols?: number
          created_at?: string
          fog?: Json
          id?: string
          items?: Json
          name: string
          rows?: number
          terrain?: Json
          tile_images?: Json
        }
        Update: {
          background_url?: string
          clue_points?: Json
          cols?: number
          created_at?: string
          fog?: Json
          id?: string
          items?: Json
          name?: string
          rows?: number
          terrain?: Json
          tile_images?: Json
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
          loot: Json
          money: number
          motor: number
          name: string
          nature: string
          side: string
          side_open: boolean
          psique: number
          traits: string[]
        }
        Insert: {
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
          loot?: Json
          money?: number
          motor?: number
          name: string
          nature?: string
          side?: string
          side_open?: boolean
          psique?: number
          traits?: string[]
        }
        Update: {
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
          loot?: Json
          money?: number
          motor?: number
          name?: string
          nature?: string
          side?: string
          side_open?: boolean
          psique?: number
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
        Insert: {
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
      answer_dilemma: {
        Args: { _character: string; _dilemma: string; _option: string }
        Returns: undefined
      }
      change_side: {
        Args: { _character: string; _delta: number; _side: string }
        Returns: undefined
      }
      close_dilemma: {
        Args: { _dilemma: string; _item_to?: string; _option: string }
        Returns: undefined
      }
      transfer_money: {
        Args: { _amount: number; _from: string; _note?: string; _to: string }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
