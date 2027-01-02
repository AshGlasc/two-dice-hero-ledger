import { useEffect, useRef, useState } from "react";
import { X, Sparkles, Brain, Eye, Zap, Flame, ChevronRight } from "lucide-react";
import { getAudioPrefs } from "@/lib/audio";
import { supabase } from "@/integrations/supabase/client";
import { usePlayerCharacterId } from "@/lib/player-character";
import { ALL_SKILLS, type AttributeKey } from "@/lib/skills";
import { SKILL_ICONS } from "@/lib/attribute-theme";
import { NETWORK_KEY } from "@/lib/fungus-tree-actions";
import { instinctSkillName, isInstinct } from "@/lib/instinct";
import { Button } from "@/components/ui/button";

export type SkillWhisper = {
  id: string;
  message: string;
  skill_key?: string | null;
  skill_name?: string | null;
  created_at: string;
};

function playWhisperSound() {
  const { muted, volume: general, effects } = getAudioPrefs();
  const volume = general * effects;
  if (muted || volume <= 0) return;
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = volume;
    out.connect(ctx.destination);

    // Tom principal (voz interior mística)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(520, now);
    osc1.frequency.exponentialRampToValueAtTime(760, now + 0.12);
    osc1.frequency.exponentialRampToValueAtTime(460, now + 0.45);

    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.linearRampToValueAtTime(0.09, now + 0.04);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

    // Harmônico etéreo
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(880, now);
    osc2.frequency.exponentialRampToValueAtTime(1020, now + 0.18);

    gain2.gain.setValueAtTime(0.001, now);
    gain2.gain.linearRampToValueAtTime(0.04, now + 0.06);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

    osc1.connect(gain1);
    gain1.connect(out);
    osc2.connect(gain2);
    gain2.connect(out);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.52);
    osc2.stop(now + 0.58);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 700);
  } catch {
    // Autoplay bloqueado pelo navegador antes de interação do usuário
  }
}

const ATTRIBUTE_METAS: Record<
  AttributeKey | "default",
  {
    name: string;
    icon: typeof Brain;
    border: string;
    bg: string;
    badge: string;
    accent: string;
    shadow: string;
  }
> = {
  intelecto: {
    name: "Intelecto",
    icon: Brain,
    border: "border-sky-500/70",
    bg: "bg-card",
    badge: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    accent: "text-sky-400",
    shadow: "shadow-lg",
  },
  psique: {
    name: "Psique",
    icon: Eye,
    border: "border-purple-500/70",
    bg: "bg-card",
    badge: "border-purple-500/40 bg-purple-500/15 text-purple-300",
    accent: "text-purple-400",
    shadow: "shadow-lg",
  },
  fisico: {
    name: "Físico",
    icon: Flame,
    border: "border-rose-500/70",
    bg: "bg-card",
    badge: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    accent: "text-rose-400",
    shadow: "shadow-lg",
  },
  motor: {
    name: "Motor",
    icon: Zap,
    border: "border-amber-500/70",
    bg: "bg-card",
    badge: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    accent: "text-amber-400",
    shadow: "shadow-lg",
  },
  default: {
    name: "Voz Interior",
    icon: Sparkles,
    border: "border-purple-500/70",
    bg: "bg-card",
    badge: "border-purple-500/40 bg-purple-500/15 text-purple-300",
    accent: "text-purple-400",
    shadow: "shadow-lg",
  },
};

/** Pensamento da rede e instinto não se perdem: aparecem ao abrir o app. */
const persisted = (w: { skill_key?: string | null; skill_name?: string | null }) =>
  w.skill_key === NETWORK_KEY || isInstinct(w.skill_name);

/** Hora do último pensamento guardado já lido neste aparelho. */
const SEEN_KEY = "rede_lida_";

export function SkillWhisperOverlay() {
  const primaryCharId = usePlayerCharacterId();
  const [fallbackCharId, setFallbackCharId] = useState<string | null>(null);
  const [whispers, setWhispers] = useState<SkillWhisper[]>([]);
  const [dismissingId, setDismissingId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("eco_caidos_character_id");
      if (stored) setFallbackCharId(stored);
    }
  }, []);

  const activeCharacterId = primaryCharId || fallbackCharId;

  // Escuta novos sussurros inseridos para este personagem
  useEffect(() => {
    if (!activeCharacterId) return;

    const channel = supabase
      .channel(`skill-whisper-overlay-${activeCharacterId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "sanity_whispers",
          filter: `character_id=eq.${activeCharacterId}`,
        },
        (payload) => {
          const row = payload.new as {
            id?: string;
            message?: string;
            skill_key?: string | null;
            skill_name?: string | null;
            created_at?: string;
          };
          if (!row.message || !row.id) return;

          const item: SkillWhisper = {
            id: row.id,
            message: row.message,
            skill_key: row.skill_key ?? null,
            skill_name: row.skill_name ?? null,
            created_at: row.created_at ?? new Date().toISOString(),
          };

          setWhispers((prev) => {
            // Evita duplicatas se o evento disparar mais de uma vez
            if (prev.some((w) => w.id === item.id)) return prev;
            return [item, ...prev];
          });
          playWhisperSound();
        },
      )
      .subscribe((status, error) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Falha ao escutar sussurros de habilidades.", error);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeCharacterId]);

  // Pensamento da rede e instinto que chegaram com o app fechado (ou com a tela apagada) aparecem na volta.
  useEffect(() => {
    if (!activeCharacterId) return;
    let live = true;
    newestRead.current = "";
    const load = () => {
      const since = localStorage.getItem(SEEN_KEY + activeCharacterId);
      void supabase
        .from("sanity_whispers")
        .select("*")
        .eq("character_id", activeCharacterId)
        .gt("created_at", since ?? new Date(Date.now() - 86_400_000).toISOString())
        .order("created_at", { ascending: false })
        .limit(30)
        .then(({ data, error }) => {
          if (error) console.error("Não foi possível buscar os pensamentos guardados.", error);
          if (!live || !data) return;
          setWhispers((prev) => [
            ...prev,
            ...data.filter(
              (row) =>
                persisted(row) &&
                !dismissed.current.has(row.id) &&
                !prev.some((w) => w.id === row.id),
            ),
          ]);
        });
    };
    load();
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [activeCharacterId]);

  const dismissed = useRef(new Set<string>());
  /** Só conta como lido quando não sobra pensamento guardado na tela: nenhum antigo se perde. */
  const newestRead = useRef("");
  const markSeen = (seen: SkillWhisper[], left: SkillWhisper[]) => {
    for (const w of seen) {
      dismissed.current.add(w.id);
      if (persisted(w) && w.created_at > newestRead.current) newestRead.current = w.created_at;
    }
    if (!activeCharacterId || !newestRead.current) return;
    if (left.some(persisted)) return;
    localStorage.setItem(SEEN_KEY + activeCharacterId, newestRead.current);
  };

  const dismissCurrent = () => {
    const current = whispers[0];
    if (!current) return;
    markSeen([current], whispers.slice(1));
    setDismissingId(current.id);
    setTimeout(() => {
      setWhispers((prev) => prev.filter((w) => w.id !== current.id));
      setDismissingId(null);
    }, 240);
  };

  const dismissAll = () => {
    const current = whispers[0];
    if (!current) return;
    markSeen(whispers, []);
    setDismissingId(current.id);
    setTimeout(() => {
      setWhispers([]);
      setDismissingId(null);
    }, 240);
  };

  const current = whispers[0];
  if (!current) return null;
  const isDismissing = dismissingId === current.id;

  // Resolve skill, atributo e portrait
  const matchedSkill = current.skill_key
    ? ALL_SKILLS.find((s) => s.key === current.skill_key)
    : undefined;

  const attributeKey: AttributeKey | "default" = matchedSkill?.attribute ?? "default";
  const meta = ATTRIBUTE_METAS[attributeKey] ?? ATTRIBUTE_METAS.default;
  const portraitUrl = current.skill_key ? SKILL_ICONS[current.skill_key] : undefined;
  const displayName = instinctSkillName(current.skill_name) || matchedSkill?.name || "Voz Interior";
  const fromInstinct = isInstinct(current.skill_name);
  const IconComponent = meta.icon;
  const fromNetwork = current.skill_key === NETWORK_KEY;

  return (
    <div
      role="region"
      aria-label="Sussurro de Habilidade"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-end p-4 sm:p-6"
    >
      <div
        className={`pointer-events-auto relative flex w-full max-w-md flex-col overflow-hidden rounded-md border transition-all duration-300 ease-out ${
          meta.border
        } ${meta.bg} ${meta.shadow} ${
          isDismissing
            ? "translate-y-4 scale-95 opacity-0"
            : "translate-y-0 scale-100 opacity-100 animate-in fade-in slide-in-from-bottom-5"
        }`}
      >
        {/* Faixa decorativa superior com gradiente sutil do atributo */}
        <div className="flex items-center justify-between border-b border-border/40 bg-zinc-900/60 px-3.5 py-2">
          <div className="flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
            </span>
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {fromNetwork
                ? "Rede de Esporos"
                : fromInstinct
                  ? "Instinto"
                  : "Sussurro do Inconsciente"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {whispers.length > 1 && (
              <span className="rounded-full bg-zinc-800/80 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                1 de {whispers.length}
              </span>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="size-6 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              onClick={dismissCurrent}
              aria-label="Dispensar sussurro"
            >
              <X className="size-3.5" />
            </Button>
          </div>
        </div>

        {/* Corpo principal do pensamento estilo Disco Elysium */}
        <div className="flex gap-3.5 p-4">
          {/* Avatar da skill ou ícone temático */}
          <div className="relative shrink-0">
            {portraitUrl ? (
              <img
                src={portraitUrl}
                alt={displayName}
                className="size-14 rounded-lg border border-border object-cover shadow-inner"
              />
            ) : (
              <div
                className={`flex size-14 items-center justify-center rounded-lg border ${meta.border} bg-zinc-900/80 shadow-inner`}
              >
                <IconComponent className={`size-7 ${meta.accent}`} />
              </div>
            )}
            <div className="absolute -bottom-1 -right-1 rounded-full border border-zinc-900 bg-zinc-950 p-0.5">
              <IconComponent className={`size-3 ${meta.accent}`} />
            </div>
          </div>

          {/* Conteúdo textual */}
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-1.5">
              <span className={`font-display text-base font-bold tracking-wide ${meta.accent}`}>
                {displayName}
              </span>
              <span
                className={`rounded border px-1.5 py-0.2 font-mono text-[10px] uppercase font-semibold ${meta.badge}`}
              >
                {fromNetwork ? "Telepatia" : (matchedSkill?.attributeName ?? meta.name)}
              </span>
            </div>

            {/* Texto do sussurro em itálico e fonte imersiva */}
            <p className="whitespace-pre-line text-sm italic leading-relaxed [overflow-wrap:anywhere] text-zinc-200">
              "{current.message}"
            </p>
          </div>
        </div>

        {/* Rodapé interativo */}
        <div className="flex items-center justify-between border-t border-border/30 bg-zinc-900/40 px-3.5 py-2">
          {whispers.length > 1 ? (
            <button
              type="button"
              onClick={dismissAll}
              className="text-xs text-muted-foreground transition hover:text-zinc-200"
            >
              Dispensar todos ({whispers.length})
            </button>
          ) : (
            <span className="text-[11px] text-muted-foreground">
              {fromNetwork ? "Pensamento de outra mente" : "Voz interior"}
            </span>
          )}

          <Button
            size="sm"
            variant="ghost"
            onClick={dismissCurrent}
            className="h-7 gap-1 px-2.5 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white"
          >
            <span>{whispers.length > 1 ? "Próximo" : "Entendido"}</span>
            <ChevronRight className="size-3" />
          </Button>
        </div>
      </div>
    </div>
  );
}
