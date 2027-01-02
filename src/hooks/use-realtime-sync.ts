import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { useMasterAuth } from "@/context/MasterAuthContext";
import type { BattleMap } from "@/lib/rpg-queries";

import { savedMapRecently } from "@/hooks/use-battle-map";
import { supabase } from "@/integrations/supabase/client";
import { eyeOf, eyeText } from "@/lib/eye";
import { movedEyeHere } from "@/lib/eye-actions";
import { isLocalRoll } from "@/lib/roll-log";
import { getPlayerCharacterId } from "@/lib/player-character";
import type { Message, Roll } from "@/lib/rpg-queries";
import { toast } from "sonner";
import { emitRoll } from "@/lib/roll-burst";
import { shouldAnnounce } from "@/lib/silent-roll";
import { formatMoney } from "@/lib/phone";

type Row = { id?: string | number; character_id?: string | null } | null;

function isBattleMap(row: unknown): row is BattleMap {
  if (!row || typeof row !== "object") return false;
  const value = row as Record<string, unknown>;
  return (
    value["id"] === 1 &&
    typeof value["cols"] === "number" &&
    typeof value["rows"] === "number" &&
    typeof value["background_url"] === "string" &&
    typeof value["theater_background_url"] === "string" &&
    typeof value["updated_at"] === "string" &&
    typeof value["terrain"] === "object" &&
    value["terrain"] !== null &&
    typeof value["tile_images"] === "object" &&
    value["tile_images"] !== null &&
    typeof value["fog"] === "object" &&
    value["fog"] !== null
  );
}

/** Aviso grande na tela de todo mundo quando alguém da mesa rola os dados. */
function announceRoll(r: Roll, viewerIsMaster: boolean, local: boolean) {
  if (!shouldAnnounce(r, viewerIsMaster) || local) return;
  emitRoll({
    name: r.character_name,
    label: r.label,
    die1: r.die1,
    die2: r.die2,
    modifier: r.modifier,
    total: r.total,
    difficulty: r.difficulty,
    outcome: r.outcome,
    hidden: r.hidden,
  });
}

/** Aviso no topo quando chega mensagem ou transferência para o personagem deste aparelho. */
function notifyMessage(m: Message) {
  const me = getPlayerCharacterId();
  if (!me || m.from_character_id === me) return;
  if (m.kind === "pix" && m.to_character_id === me) {
    toast.success(`💴 ${formatMoney(m.amount ?? 0)} de ${m.from_name}`);
  } else if (m.to_character_id === me || m.to_character_id === null) {
    toast(`📱 ${m.from_name || "Desconhecido"}: ${m.body.slice(0, 80)}`);
  }
}

/**
 * Escuta mudanças no banco e atualiza a tela de todo mundo que está com o site aberto.
 * Espera as edições locais terminarem para não "pular" valores enquanto alguém clica.
 */
export function useRealtimeSync() {
  const qc = useQueryClient();
  const { isMaster } = useMasterAuth();
  const masterRef = useRef(isMaster);
  masterRef.current = isMaster;

  useEffect(() => {
    const pending = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;

    let waits = 0;
    const flush = () => {
      // Espera edições locais terminarem, mas nunca mais que ~2s (evita mapa "congelado").
      if (qc.isMutating() > 0 && waits < 5) {
        waits += 1;
        timer = setTimeout(flush, 400);
        return;
      }
      waits = 0;
      timer = undefined;
      for (const k of pending) {
        const key = JSON.parse(k) as unknown[];
        qc.invalidateQueries({ queryKey: key });
      }
      pending.clear();
    };

    const queue = (...keys: unknown[][]) => {
      for (const k of keys) pending.add(JSON.stringify(k));
      if (!timer) timer = setTimeout(flush, 120);
    };

    const sheetKey = (row: Row) => (row?.character_id ? ["sheet", row.character_id] : ["sheet"]);

    type Payload = {
      eventType: string;
      new: Record<string, unknown>;
      old: Record<string, unknown>;
    };
    const pick = (p: Payload, field: string) =>
      (p.new && field in p.new ? p.new : p.old) as Row;

    // Um canal por tabela: se uma tabela falhar, as outras continuam ao vivo.
    const handlers: Record<string, (p: Payload) => void> = {
      characters: (p) => {
        const row = pick(p, "id");
        queue(["characters"], ["group"], ["combat_group"], row?.id ? ["sheet", row.id] : ["sheet"]);
      },
      character_skills: (p) =>
        queue(["group"], ["combat_group"], sheetKey(pick(p, "character_id"))),
      body_parts: (p) => {
        const row = pick(p, "character_id");
        queue(["group"], ["combat_group"], sheetKey(row), row?.character_id ? ["body_parts", row.character_id] : ["body_parts"]);
      },
      weapons: (p) =>
        queue(sheetKey(pick(p, "character_id")), ["group"], ["combat_group"]),
      backpack_items: (p) =>
        queue(sheetKey(pick(p, "character_id")), ["group"], ["combat_group"]),
      map_layouts: () => queue(["map_layouts"]),
      rolls: (p) => {
        if (p.eventType === "INSERT") {
          const roll = p.new as unknown as Roll;
          announceRoll(roll, masterRef.current, isLocalRoll(roll));
        }
        queue(["rolls"], ["public_rolls"]);
      },
      app_settings: (p) => {
        // A mesa toda sente quando a ADB chega mais perto.
        const before = eyeOf(qc.getQueryData(["app_settings"]));
        const now = eyeOf(p.new);
        if (before !== null && now !== null && now > before && !movedEyeHere(now))
          toast.warning(`Olho da ADB: ${eyeText(now)}`);
        // Já guarda o passo novo: outro evento da mesma linha não repete o aviso.
        if (now !== null)
          qc.setQueryData(["app_settings"], (old: object | null | undefined) =>
            old ? { ...old, eye_level: now } : old,
          );
        queue(["app_settings"]);
      },
      gm_notes: () => queue(["gm_notes"]),
      monsters: () => queue(["monsters"]),
      combatants: () => queue(["combat"]),
      combat_state: () => queue(["combat"]),
      battle_map: (p) => {
        if (p.eventType !== "DELETE" && isBattleMap(p.new)) {
          if (qc.isMutating() > 0 || savedMapRecently()) queue(["battle_map"]);
          else qc.setQueryData<BattleMap>(["battle_map"], p.new);
          return;
        }
        queue(["battle_map"]);
      },
      battle_map_items: () => queue(["battle_map_items"]),
      map_clue_finds: () => queue(["map_clue_finds"]),
      combat_events: () => queue(["combat_events"]),
      messages: (p) => {
        if (p.eventType === "INSERT") notifyMessage(p.new as unknown as Message);
        queue(["messages"]);
      },
      phone_contacts: () => queue(["phone_contacts"]),
      phone_clues: () => queue(["phone_clues"]),
      phone_gallery: () => queue(["phone_gallery"]),
      catalog_items: () => queue(["catalog_items"]),
      whisper_presets: () => queue(["whisper_presets"]),
      sanity_whispers: () => queue(["sanity_whispers"]),
      regional_maps: () => queue(["regional_maps"]),
      regional_map_pins: () => queue(["regional_map_pins"]),
      dilemmas: () => queue(["dilemmas"]),
      dilemma_votes: () => queue(["dilemma_votes"]),
      group_base: () => queue(["group_base"]),
      character_secrets: () => queue(["character_secrets"]),
      xp_events: () => queue(["xp"]),
      scene_closes: () => queue(["xp"]),
    };

    const reconnectQueries: Record<string, unknown[][]> = {
      characters: [["characters"], ["group"], ["combat_group"], ["sheet"]],
      character_skills: [["group"], ["combat_group"], ["sheet"]],
      body_parts: [["group"], ["combat_group"], ["sheet"], ["body_parts"]],
      weapons: [["group"], ["combat_group"], ["sheet"]],
      backpack_items: [["group"], ["combat_group"], ["sheet"]],
      map_layouts: [["map_layouts"]],
      rolls: [["rolls"], ["public_rolls"]],
      app_settings: [["app_settings"]],
      gm_notes: [["gm_notes"]],
      monsters: [["monsters"]],
      combatants: [["combat"]],
      combat_state: [["combat"]],
      battle_map: [["battle_map"]],
      battle_map_items: [["battle_map_items"]],
      map_clue_finds: [["map_clue_finds"]],
      combat_events: [["combat_events"]],
      messages: [["messages"]],
      phone_contacts: [["phone_contacts"]],
      phone_clues: [["phone_clues"]],
      phone_gallery: [["phone_gallery"]],
      catalog_items: [["catalog_items"]],
      whisper_presets: [["whisper_presets"]],
      sanity_whispers: [["sanity_whispers"]],
      regional_maps: [["regional_maps"]],
      regional_map_pins: [["regional_map_pins"]],
      dilemmas: [["dilemmas"]],
      dilemma_votes: [["dilemma_votes"]],
      group_base: [["group_base"]],
      character_secrets: [["character_secrets"]],
      xp_events: [["xp"]],
      scene_closes: [["xp"]],
    };

    const suffix = Math.random().toString(36).slice(2);
    let firstConnect = true;
    const channels = Object.entries(handlers).map(([table, handler]) =>
      supabase
        .channel(`mesa-${table}-${suffix}`)
        .on("postgres_changes", { event: "*", schema: "public", table }, (p) =>
          handler(p as unknown as Payload),
        )
        .subscribe((status, error) => {
          if (status === "SUBSCRIBED") {
            if (!firstConnect) queue(...(reconnectQueries[table] ?? []));
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            console.error(`A sincronização ao vivo de "${table}" falhou.`, error);
          }
        }),
    );
    // Confere as consultas sincronizadas depois da conexão inicial, para cobrir a janela de conexão.
    const firstTimer = setTimeout(() => {
      firstConnect = false;
      for (const keys of Object.values(reconnectQueries)) queue(...keys);
    }, 1500);

    // Celular voltou da tela bloqueada: atualiza na hora.
    const onVisible = () => {
      if (document.visibilityState === "visible") void qc.invalidateQueries();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (timer) clearTimeout(timer);
      clearTimeout(firstTimer);
      document.removeEventListener("visibilitychange", onVisible);
      for (const c of channels) void supabase.removeChannel(c);
    };
  }, [qc]);
}
