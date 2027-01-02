import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  Clapperboard,
  Clock,
  Crown,
  Dices,
  Eraser,
  Eye,
  LogOut,
  Settings,
  ShieldAlert,
  Swords,
  Users,
  X,
  Sparkles,
  Coffee,
  Droplets,
  Utensils,
} from "lucide-react";
import { MasterAudioSection } from "@/components/rpg/MasterAudioSection";
import { BackupSection } from "@/components/rpg/BackupSection";
import { Scenes } from "@/components/rpg/Scenes";
import { NpcGenerator } from "@/components/rpg/NpcGenerator";
import { MasterEye } from "@/components/rpg/Eye";
import { DilemmaSection } from "@/components/rpg/DilemmaSection";
import { RegionalMapViewer } from "@/components/rpg/RegionalMap";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { BodyMap } from "@/components/rpg/BodyMap";
import { ChangePinDialog } from "@/components/rpg/ChangePinDialog";
import { MasterCompanion } from "@/components/rpg/Companion";
import { MasterSides } from "@/components/rpg/Sides";
import { MasterFungus } from "@/components/rpg/WeaponMods";
import { MasterInfection } from "@/components/rpg/Infection";
import { MasterSanity } from "@/components/rpg/Sanity";
import { SendWhisperDialog } from "@/components/rpg/SendWhisperDialog";
import { InlineField } from "@/components/rpg/InlineField";
import { MasterLockScreen } from "@/components/rpg/MasterLockScreen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { supabase } from "@/integrations/supabase/client";
import { ATTRIBUTE_THEME } from "@/lib/attribute-theme";
import {
  attackToWeaponPayload,
  getSkillLabel,
  isCustomAttack,
  parseWeaponToAttack,
} from "@/lib/custom-attacks";
import { changeHp, skillValueFor } from "@/lib/combat";
import { logRolls } from "@/lib/roll-log";
import { isDominated, SHUT_MIND } from "@/lib/dominate";
import { changeSanity } from "@/lib/sanity-actions";
import { needsScar, sanityMaxOf, sanityOf } from "@/lib/sanity";
import { infectionStage } from "@/lib/infection";
import {
  gmNotesQuery,
  groupQuery,
  rollsQuery,
  type Character,
  type GroupData,
} from "@/lib/rpg-queries";
import { loadDiscordWebhookUrl, saveDiscordWebhookUrl } from "@/lib/discord-webhook";
import {
  ALL_SKILLS,
  ATTRIBUTES,
  DIFFICULTIES,
  OUTCOME_CLASS,
  OUTCOME_TEXT,
  roll2d6,
  type RollOutcome,
  type RollResult,
} from "@/lib/skills";
import {
  appSettingsQuery,
  applyMasterDifficulty,
  parseDifficultyModifiers,
  saveDifficultyModifiers,
} from "@/lib/difficulty";
import { cn } from "@/lib/utils";
import { passiveScore, ROLEPLAY_PASSIVES } from "@/lib/passives";
import { maxEnergyFor } from "@/lib/survival";
import type { SurvivalState } from "@/lib/survival";

export const Route = createFileRoute("/_authenticated/mestre")({
  head: () => ({
    meta: [
      { title: "Painel do mestre — Eco dos Caídos" },
      {
        name: "description",
        content:
          "Painel do mestre do Eco dos Caídos: visão do grupo, testes em grupo, iniciativa, rolagens ao vivo e notas da sessão.",
      },
      { property: "og:title", content: "Painel do mestre — Eco dos Caídos" },
      {
        property: "og:description",
        content: "Testes em grupo, iniciativa, rolagens ao vivo e notas para mestrar a sessão.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(groupQuery),
    ]);
  },
  component: GmPage,
});

type GroupResult = { id: string; name: string; result: RollResult };

function GmPage() {
  const { isMaster, isLoading, lock } = useMasterAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="font-display text-lg uppercase tracking-wider text-muted-foreground animate-pulse">
          Verificando credenciais do mestre...
        </p>
      </div>
    );
  }

  if (!isMaster) {
    return <MasterLockScreen />;
  }

  return <GmPageContent onLock={lock} />;
}

const GM_TABS = [
  { key: "grupo", label: "Grupo", icon: Users },
  { key: "cena", label: "Cena", icon: Clapperboard },
  { key: "testes", label: "Testes", icon: Dices },
  { key: "ajustes", label: "Ajustes", icon: Settings },
] as const;
type GmTab = (typeof GM_TABS)[number]["key"];

const GM_TAB_STORAGE = "gm-panel-tab";

const isGmTab = (value: unknown): value is GmTab => GM_TABS.some((t) => t.key === value);

/** Aba aberta do painel: lembrada na sessão; um link com âncora (#mapa-do-mundo) tem prioridade. */
function useGmTab() {
  const [tab, setTab] = useState<GmTab>("grupo");

  const select = (next: GmTab) => {
    setTab(next);
    try {
      sessionStorage.setItem(GM_TAB_STORAGE, next);
    } catch {
      // Armazenamento bloqueado: só não lembra da aba.
    }
  };

  useEffect(() => {
    // Lido depois de montar para o HTML do servidor não divergir do navegador.
    const openHash = () => {
      const target = document.getElementById(window.location.hash.slice(1));
      const owner = target?.closest<HTMLElement>("[data-gm-tab]")?.dataset["gmTab"];
      if (!target || !isGmTab(owner)) return false;
      setTab(owner);
      if (target instanceof HTMLDetailsElement) target.open = true;
      requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
      return true;
    };
    if (!openHash()) {
      try {
        const saved = sessionStorage.getItem(GM_TAB_STORAGE);
        if (isGmTab(saved)) setTab(saved);
      } catch {
        // Armazenamento bloqueado: fica na aba do grupo.
      }
    }
    window.addEventListener("hashchange", openHash);
    return () => window.removeEventListener("hashchange", openHash);
  }, []);

  return [tab, select] as const;
}

/** Bloco alto que começa fechado. O conteúdo continua montado. */
function Fold({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <details id={id} className="group/fold scroll-mt-32">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg border border-border bg-card px-4 py-2 [&::-webkit-details-marker]:hidden">
        <span className="font-display text-xl font-bold uppercase">{title}</span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open/fold:rotate-180" />
      </summary>
      <div className="mt-3 space-y-3 [&_h2]:sr-only">{children}</div>
    </details>
  );
}

function GmPageContent({ onLock }: { onLock: () => void }) {
  const { data: group } = useSuspenseQuery(groupQuery);
  const [tab, selectTab] = useGmTab();
  const pendingCount = group.weapons
    .filter(isCustomAttack)
    .map(parseWeaponToAttack)
    .filter((a) => a.status === "pending").length;

  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 py-4 md:px-6 md:py-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="label-caps text-primary">Bastidores da mesa</span>
            <span className="flex items-center gap-1 rounded bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
              <Crown className="size-3" /> Mestre Ativo
            </span>
          </div>
          <h1 className="mt-1 text-3xl font-bold uppercase leading-none md:text-5xl">
            Painel do mestre
          </h1>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onLock}
          className="min-h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="mr-1.5 size-3.5" /> Bloquear Mestre
        </Button>
      </header>

      {/* Fica presa logo abaixo da barra do topo (h-14). */}
      <div
        role="tablist"
        aria-label="Seções do painel"
        className="sticky top-14 z-30 -mx-4 grid grid-cols-4 gap-1 border-b border-border bg-background px-4 py-2 md:-mx-6 md:px-6"
      >
        {GM_TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`gm-tab-${key}`}
            data-prep={key === "ajustes" ? true : undefined}
            aria-selected={tab === key}
            aria-controls={`gm-panel-${key}`}
            onClick={() => selectTab(key)}
            className={cn(
              "relative flex min-h-11 flex-col items-center justify-center rounded-md border px-1 py-1 text-xs font-semibold uppercase sm:flex-row sm:gap-2 sm:text-sm",
              tab === key
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground",
            )}
          >
            <Icon className="size-4" />
            {label}
            {key === "grupo" && pendingCount > 0 && (
              <span
                aria-label={`${pendingCount} ${pendingCount === 1 ? "ataque pendente" : "ataques pendentes"}`}
                className="absolute -right-1 -top-1 min-w-5 rounded-full bg-warning px-1 text-[11px] leading-5 text-background"
              >
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Ouvinte de Pedidos de Vozes na Cabeça (Monólogo sob demanda): aparece em qualquer aba */}
      <VoiceRequestListener />

      {/* As abas fechadas ficam montadas (hidden): áudio e ouvintes continuam ativos. */}
      <div
        role="tabpanel"
        id="gm-panel-grupo"
        aria-labelledby="gm-tab-grupo"
        data-gm-tab="grupo"
        hidden={tab !== "grupo"}
        className="space-y-6"
      >
        {/* Ataques pendentes — seção de aprovação */}
        <PendingAttacks group={group} />
        <div className="flex justify-end">
          <PartyRestButton group={group} />
        </div>
        <PartyOverview group={group} />
        <PartySurvivalControls group={group} />
        <MasterSides characters={group.characters} />
      </div>

      <div
        role="tabpanel"
        id="gm-panel-cena"
        aria-labelledby="gm-tab-cena"
        data-gm-tab="cena"
        hidden={tab !== "cena"}
        className="space-y-6"
      >
        <MasterEye />
        <Scenes />
        <DilemmaSection characters={group.characters} />
        {/* Controle de Áudio, Clima e Trilhas da Mesa */}
        <Fold title="Áudio e clima">
          <MasterAudioSection />
        </Fold>
        <Fold id="mapa-do-mundo" title="Mapa do Mundo">
          <p className="text-sm text-muted-foreground">
            Mapa e locais da campanha. Jogadores veem apenas os pontos revelados.
          </p>
          <RegionalMapViewer isMaster />
        </Fold>
        <NpcGenerator />
        <GmNotes />
      </div>

      <div
        role="tabpanel"
        id="gm-panel-testes"
        aria-labelledby="gm-tab-testes"
        data-gm-tab="testes"
        hidden={tab !== "testes"}
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]"
      >
        <div className="space-y-6">
          <GroupTest group={group} />
          <Fold title="Percepções passivas">
            <PassivePerceptions group={group} />
          </Fold>
          <Fold title="Dificuldade da mesa">
            <DifficultyControl group={group} />
          </Fold>
        </div>
        <RollFeed />
      </div>

      <div
        role="tabpanel"
        id="gm-panel-ajustes"
        aria-labelledby="gm-tab-ajustes"
        data-gm-tab="ajustes"
        hidden={tab !== "ajustes"}
        className="space-y-6"
      >
        <MasterFungus />
        <DiscordWebhookSettings />
        <BackupSection />
        <div className="flex flex-wrap gap-2">
          <ChangePinDialog />
        </div>
      </div>
    </main>
  );
}

function PartySurvivalControls({ group }: { group: GroupData }) {
  const qc = useQueryClient();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [applying, setApplying] = useState<"hunger" | "thirst" | null>(null);

  const advanceSurvival = async (kind: "hunger" | "thirst") => {
    const selected = group.characters.filter((character) => selectedIds.includes(character.id));
    if (!selected.length) {
      toast.error("Nenhum personagem selecionado.");
      return;
    }

    setApplying(kind);
    type SurvivalPatch = Pick<Character, "energia_atual" | "energia_maxima"> &
      Partial<Pick<Character, "hunger_state" | "thirst_state">>;
    const patches = new Map<string, { ids: string[]; values: SurvivalPatch }>();
    for (const character of selected) {
      const stateKey = kind === "hunger" ? "hunger_state" : "thirst_state";
      const current = character[stateKey] ?? "satisfeito";
      const states: SurvivalState[] = ["satisfeito", "amarelo", "vermelho"];
      const currentState = states.find((state) => state === current) ?? "satisfeito";
      const currentIndex = states.indexOf(currentState);
      if (currentIndex >= states.length - 1) continue;
      const nextState = states[currentIndex + 1]!;

      const vigorBonus =
        group.skills.find(
          (skill) => skill.character_id === character.id && skill.skill_key === "vigor",
        )
          ?.bonus ?? 0;
      const willBonus =
        group.skills.find(
          (skill) => skill.character_id === character.id && skill.skill_key === "vontade",
        )
          ?.bonus ?? 0;
      const nextVitals = { ...character, [stateKey]: nextState };
      const energyMax = maxEnergyFor(nextVitals, vigorBonus, willBonus);
      const values: SurvivalPatch =
        kind === "hunger"
          ? {
              hunger_state: nextState,
              energia_maxima: energyMax,
              energia_atual: Math.min(character.energia_atual, energyMax),
            }
          : {
              thirst_state: nextState,
              energia_maxima: energyMax,
              energia_atual: Math.min(character.energia_atual, energyMax),
            };
      const key = JSON.stringify(values);
      const patch = patches.get(key) ?? { ids: [], values };
      patch.ids.push(character.id);
      patches.set(key, patch);
    }

    if (!patches.size) {
      toast("Os personagens selecionados já estão no nível máximo.");
      setApplying(null);
      return;
    }

    try {
      const failures = (
        await Promise.all(
          [...patches.values()].map(async ({ ids, values }) => {
            const { error } = await supabase.from("characters").update(values).in("id", ids);
            return error ? [{ ids, message: error.message }] : [];
          }),
        )
      ).flat();
      const failedIds = failures.flatMap((failure) => failure.ids);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["group"] }),
        qc.invalidateQueries({ queryKey: ["characters"] }),
        qc.invalidateQueries({ queryKey: ["combat_group"] }),
        qc.invalidateQueries({ queryKey: ["sheet"] }),
      ]);
      // Quem falhou continua marcado: basta clicar de novo.
      setSelectedIds(failedIds);
      if (failures.length) {
        const names = selected.filter((ch) => failedIds.includes(ch.id)).map((ch) => ch.name);
        const reasons = [...new Set(failures.map((failure) => failure.message))];
        toast.error(`Não foi possível atualizar ${names.join(", ")}: ${reasons.join("; ")}`);
      } else {
        toast.success(
          kind === "hunger"
            ? "Fome avançada para os selecionados."
            : "Sede avançada para os selecionados.",
        );
      }
    } catch (error) {
      toast.error(
        `Não foi possível aplicar a alteração: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    } finally {
      setApplying(null);
    }
  };

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div>
        <h2 className="font-display text-xl font-bold uppercase">Sobrevivência do grupo</h2>
        <p className="text-sm text-muted-foreground">
          Avança a fome ou a sede dos personagens selecionados em um nível.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {group.characters.map((character) => {
          const checked = selectedIds.includes(character.id);
          return (
            <label
              key={character.id}
              className="flex cursor-pointer items-center gap-2 rounded border border-border px-2 py-1.5 text-sm"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() =>
                  setSelectedIds((ids) =>
                    checked
                      ? ids.filter((id) => id !== character.id)
                      : [...ids, character.id],
                  )
                }
              />
              {character.name}
            </label>
          );
        })}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() =>
            setSelectedIds((ids) =>
              ids.length === group.characters.length ? [] : group.characters.map((c) => c.id),
            )
          }
        >
          {selectedIds.length === group.characters.length ? "Desmarcar todos" : "Selecionar todos"}
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={!selectedIds.length || applying !== null}
          onClick={() => void advanceSurvival("hunger")}
        >
          <Utensils /> Dar Fome
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!selectedIds.length || applying !== null}
          onClick={() => void advanceSurvival("thirst")}
        >
          <Droplets /> Dar Sede
        </Button>
      </div>
    </section>
  );
}

function PartyRestButton({ group }: { group: GroupData }) {
  const qc = useQueryClient();
  const restMutation = useMutation({
    mutationFn: async () => {
      // 1. Restaura a energia de cada personagem
      for (const ch of group.characters) {
        const vigorBonus =
          group.skills.find((skill) => skill.character_id === ch.id && skill.skill_key === "vigor")
            ?.bonus ?? 0;
        const willBonus =
          group.skills.find((skill) => skill.character_id === ch.id && skill.skill_key === "vontade")
            ?.bonus ?? 0;
        const energyMax = maxEnergyFor(ch, vigorBonus, willBonus);
        const { error } = await supabase
          .from("characters")
          .update({
            energia_atual: energyMax,
            energia_maxima: energyMax,
          })
          .eq("id", ch.id);
        if (error) throw error;
      }
      // 2. Quem está em combate recupera 2 PV (o PV só existe em combate)
      const { data: fighters, error: readError } = await supabase
        .from("combatants")
        .select("*")
        .eq("kind", "character");
      if (readError) throw readError;
      for (const fighter of fighters) {
        // Quem está no chão não levanta dormindo: precisa de socorro.
        if ((fighter.hp_current ?? 0) <= 0 && fighter.downed) continue;
        const max = fighter.hp_max ?? 0;
        const next = changeHp(fighter.hp_current ?? 0, 2, max);
        if (next === fighter.hp_current) continue;
        const { error: healError } = await supabase
          .from("combatants")
          .update({ hp_current: next })
          .eq("id", fighter.id);
        if (healError) throw healError;
      }
      // 3. Cada ferimento melhora um nível (primeiro os leves, para um grave não pular dois)
      for (const [from, to] of [
        [1, 0],
        [2, 1],
      ] as const) {
        const { error: woundError } = await supabase
          .from("body_parts")
          .update({ state: to })
          .eq("state", from);
        if (woundError) throw woundError;
      }
      // 4. Limpa condições temporárias dos combatentes
      const { data: scene, error: sceneError } = await supabase
        .from("combatants")
        .select("id, conditions, controller_id");
      if (sceneError) throw sceneError;
      // Dominado volta a ser hostil, e chefe de mente fechada continua assim.
      const special = scene.filter((x) => isDominated(x) || x.conditions.includes(SHUT_MIND));
      const others = scene.filter((x) => !special.includes(x)).map((x) => x.id);
      const results = await Promise.all([
        ...special.map((x) =>
          supabase
            .from("combatants")
            .update({
              conditions: x.conditions.filter((c) => c === SHUT_MIND),
              condition_durations: {},
              ...(isDominated(x) ? { controller_id: null } : {}),
            })
            .eq("id", x.id),
        ),
        ...(others.length > 0
          ? [
              supabase
                .from("combatants")
                .update({ conditions: [], condition_durations: {} })
                .in("id", others),
            ]
          : []),
      ]);
      for (const { error } of results) if (error) throw error;
      // 5. Por último: se algo acima falhar, repetir o descanso não devolve sanidade em dobro
      for (const ch of group.characters)
        await changeSanity(ch.id, 1, "Descanso da Cena", { quiet: true });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["characters"] });
      await qc.invalidateQueries({ queryKey: ["group"] });
      await qc.invalidateQueries({ queryKey: ["combat"] });
      await qc.invalidateQueries({ queryKey: ["combat_group"] });
      await qc.invalidateQueries({ queryKey: ["body_parts"] });
      await qc.invalidateQueries({ queryKey: ["sheet"] });
      toast.success(
        "Descanso da Cena aplicado! Energia recuperada, +1 de sanidade para quem perdeu, +2 PV para quem está em combate, ferimentos melhores e condições limpas.",
      );
    },
    onError: (err: Error) => toast.error(`Erro ao aplicar descanso: ${err.message}`),
  });

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => restMutation.mutate()}
      disabled={restMutation.isPending}
      className="gap-1.5 border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20"
      title="Restaura a energia de todos, devolve 1 de sanidade, dá +2 PV aos personagens em combate, melhora cada ferimento em um nível e limpa condições temporárias"
    >
      <Coffee className="size-3.5" /> Descanso da Cena
    </Button>
  );
}

function DiscordWebhookSettings() {
  const [url, setUrl] = useState("");
  useEffect(() => {
    void loadDiscordWebhookUrl(true).then(setUrl);
  }, []);

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-5">
      <div>
        <p className="label-caps text-primary">Integração opcional</p>
        <h2 className="font-display text-xl font-bold uppercase">Webhook do Discord</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Envia rolagens públicas e início de combate. Rolagens ocultas nunca são enviadas. O
          endereço fica salvo somente neste navegador.
        </p>
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={async (event) => {
          event.preventDefault();
          const error = await saveDiscordWebhookUrl(url);
          if (error) {
            toast.error(error);
            return;
          }
          toast.success(url.trim() ? "Webhook salvo para toda a mesa." : "Webhook removido.");
        }}
      >
        <Input
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://discord.com/api/webhooks/..."
          aria-label="URL do webhook do Discord"
        />
        <Button type="submit" variant="outline">
          Salvar webhook
        </Button>
      </form>
      <p className="text-xs text-warning">
        A URL vale como senha e serve para toda a mesa: qualquer rolagem pública vai para o
        canal.
      </p>
    </section>
  );
}

function PendingAttacks({ group }: { group: GroupData }) {
  const qc = useQueryClient();
  const allWeapons = group.weapons;

  const pending = allWeapons
    .filter(isCustomAttack)
    .map(parseWeaponToAttack)
    .filter((a) => a.status === "pending");

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      // Lê o weapon atual para montar o payload correto
      const atk = allWeapons.find((w) => w.id === id);
      if (!atk) throw new Error("Arma não encontrada");
      const parsed = parseWeaponToAttack(atk);
      const payload = attackToWeaponPayload({
        name: parsed.name,
        skillKey: parsed.skillKey,
        turnsCost: parsed.turnsCost,
        diceCount: parsed.diceCount,
        description: parsed.description,
        status,
        ...(parsed.effectCondition !== undefined
          ? { effectCondition: parsed.effectCondition }
          : {}),
        ...(parsed.defenseDebuff !== undefined ? { defenseDebuff: parsed.defenseDebuff } : {}),
        energyCost: parsed.energyCost,
        range: parsed.range,
        reach: parsed.reach,
        resistanceType: parsed.resistanceType,
        damageType: parsed.damageType,
        durationRounds: parsed.durationRounds,
        damageFormula: parsed.damageFormula,
        accuracy: parsed.accuracy ?? 0,
        ...(parsed.linkedWeaponId ? { linkedWeaponId: parsed.linkedWeaponId } : {}),
      });
      const { error } = await supabase.from("weapons").update(payload).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_, { status }) => {
      toast.success(status === "approved" ? "Ataque aprovado!" : "Ataque recusado.");
      void qc.invalidateQueries({ queryKey: ["group"] });
    },
    onError: () => toast.error("Erro ao atualizar ataque."),
  });

  if (pending.length === 0) return null;

  return (
    <section className="rounded-lg border border-warning/50 bg-warning/5 p-5 shadow-paint animate-in fade-in">
      <div className="mb-4 flex items-center gap-2">
        <ShieldAlert className="size-5 text-warning" />
        <div>
          <p className="label-caps text-warning">Revisão necessária</p>
          <h2 className="text-2xl font-bold uppercase">
            Ataques Pendentes{" "}
            <span className="ml-1 rounded-full bg-warning/20 px-2 py-0.5 font-display text-lg text-warning">
              {pending.length}
            </span>
          </h2>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {pending.map((atk) => {
          const owner = group.characters.find((c) => c.id === atk.ownerId);
          return (
            <div
              key={atk.id}
              className="flex flex-col justify-between rounded-lg border border-warning/30 bg-card p-4"
            >
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className="border-warning/60 bg-warning/10 text-[11px] text-warning gap-1"
                  >
                    <Clock className="size-3 animate-pulse" /> Pendente
                  </Badge>
                  {owner && (
                    <span className="truncate text-xs text-muted-foreground">{owner.name}</span>
                  )}
                </div>
                <h3 className="font-display text-xl font-bold uppercase leading-tight">
                  {atk.name}
                </h3>
                <p className="text-xs text-primary">{getSkillLabel(atk.skillKey)}</p>
                {atk.description && (
                  <p className="mt-1 text-xs italic text-foreground/70">{atk.description}</p>
                )}
                <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Clock className="size-3" />
                    {atk.turnsCost} {atk.turnsCost === 1 ? "turno" : "turnos"}
                  </span>
                  <span className="flex items-center gap-1">
                    <Dices className="size-3" />
                    {atk.diceCount}d6
                  </span>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 h-8 border-success/50 text-success hover:bg-success/10 text-xs"
                  disabled={updateStatus.isPending}
                  onClick={() => updateStatus.mutate({ id: atk.id, status: "approved" })}
                >
                  <Check className="mr-1 size-3" /> Aprovar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 h-8 border-destructive/50 text-destructive hover:bg-destructive/10 text-xs"
                  disabled={updateStatus.isPending}
                  onClick={() => updateStatus.mutate({ id: atk.id, status: "rejected" })}
                >
                  <X className="mr-1 size-3" /> Recusar
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Percepções passivas: sem rolar dado, mostra quem percebe algo na cena.
 * Valor passivo = 6 + skill; passa quem alcança a dificuldade escolhida.
 */
function PassivePerceptions({ group }: { group: GroupData }) {
  const [difficulty, setDifficulty] = useState(10);
  const [whisperModal, setWhisperModal] = useState<{
    open: boolean;
    skillKey: string;
    skillName: string;
    passingIds: string[];
  }>({
    open: false,
    skillKey: "",
    skillName: "",
    passingIds: [],
  });

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-paint">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <Eye className="size-5 text-primary" />
        <h2 className="text-2xl font-bold uppercase">Percepções passivas</h2>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">
        Sem pedir rolagem: quem tem valor passivo (6 + perícia) igual ou maior que a dificuldade da
        cena percebe sozinho. A informação vai só para essa pessoa.
      </p>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {DIFFICULTIES.slice(0, 6).map((d) => (
          <button
            key={d.value}
            type="button"
            onClick={() => setDifficulty(d.value)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              difficulty === d.value
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground",
            )}
          >
            {d.name} {d.value}
          </button>
        ))}
      </div>
      {group.characters.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum personagem na mesa.</p>
      ) : (
        <ul className="space-y-3">
          {ROLEPLAY_PASSIVES.map((p) => {
            const skillName = ALL_SKILLS.find((s) => s.key === p.key)?.name ?? p.key;
            const scores = group.characters
              .map((ch) => ({
                id: ch.id,
                name: ch.name,
                score: passiveScore(skillValueFor(group, ch.id, p.key)),
              }))
              .sort((a, b) => b.score - a.score);
            const passing = scores.filter((s) => s.score >= difficulty);
            return (
              <li key={p.key} className="rounded-md border border-border bg-background p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-semibold">{skillName}</span>
                    <span className="text-xs text-muted-foreground">{p.hint}</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1.5 text-xs text-primary hover:bg-primary/10"
                    onClick={() =>
                      setWhisperModal({
                        open: true,
                        skillKey: p.key,
                        skillName,
                        passingIds: passing.map((s) => s.id),
                      })
                    }
                  >
                    <Sparkles className="size-3.5" />
                    Sussurrar
                  </Button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {scores.map((s) => (
                    <span
                      key={s.id}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-xs",
                        s.score >= difficulty
                          ? "border-success bg-success/10 font-semibold text-success"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      {s.name} · {s.score}
                    </span>
                  ))}
                </div>
                {passing.length === 0 && (
                  <p className="mt-1.5 text-xs text-muted-foreground">Ninguém percebe sozinho.</p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <SendWhisperDialog
        open={whisperModal.open}
        onOpenChange={(open) => setWhisperModal((prev) => ({ ...prev, open }))}
        skillKey={whisperModal.skillKey}
        skillName={whisperModal.skillName}
        group={group}
        defaultPassingIds={whisperModal.passingIds}
      />
    </section>
  );
}

function GroupTest({ group }: { group: GroupData }) {
  const [skillKey, setSkillKey] = useState("percepcao");
  const [difficulty, setDifficulty] = useState("10");
  const [title, setTitle] = useState("");
  const [results, setResults] = useState<GroupResult[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const chosen = group.characters.filter((c) => !excluded.includes(c.id));
  const { data: appSettings } = useQuery(appSettingsQuery);

  const run = (key: string, dc: number | null, label: string) => {
    if (chosen.length === 0) {
      toast("Nenhum personagem selecionado para a rolagem.");
      return;
    }
    const rolled = chosen
      .map((c) => {
        const test = applyMasterDifficulty(dc, appSettings?.difficulty_modifiers, c.id, key);
        return {
          id: c.id,
          name: c.name,
          masterBonus: test.masterBonus,
          result: roll2d6(skillValueFor(group, c.id, key), test.difficulty),
        };
      })
      .sort((a, b) => b.result.total - a.result.total);
    setResults(rolled);
    setTitle(label);
    void logRolls(
      rolled.map((r) => ({
        characterId: r.id,
        characterName: r.name,
        label,
        result: r.result,
        skillKey: key,
        ...(r.masterBonus !== 0 ? { masterBonus: r.masterBonus } : {}),
      })),
    );
  };

  const skillName = ALL_SKILLS.find((s) => s.key === skillKey)?.name ?? "";

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-paint">
      <div className="mb-4 flex items-center gap-2">
        <Users className="size-5 text-primary" />
        <h2 className="text-2xl font-bold uppercase">Teste em grupo</h2>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="label-caps mr-1 text-muted-foreground">Quem rola</span>
        {group.characters.map((c) => {
          const on = !excluded.includes(c.id);
          return (
            <label
              key={c.id}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm",
                on
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground",
              )}
            >
              <input
                type="checkbox"
                className="accent-primary"
                checked={on}
                onChange={() =>
                  setExcluded((x) => (on ? [...x, c.id] : x.filter((id) => id !== c.id)))
                }
              />
              {c.name}
            </label>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="space-y-1.5">
          <span className="label-caps text-muted-foreground">Perícia</span>
          <Select value={skillKey} onValueChange={setSkillKey}>
            <SelectTrigger aria-label="Perícia do teste">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ATTRIBUTES.map((a) => (
                <SelectGroup key={a.key}>
                  <SelectLabel className={ATTRIBUTE_THEME[a.key].text}>{a.name}</SelectLabel>
                  {a.skills.map((s) => (
                    <SelectItem key={s.key} value={s.key}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1.5">
          <span className="label-caps text-muted-foreground">Dificuldade</span>
          <Select value={difficulty} onValueChange={setDifficulty}>
            <SelectTrigger aria-label="Dificuldade do teste">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sem dificuldade</SelectItem>
              {DIFFICULTIES.map((d) => (
                <SelectItem key={d.value} value={String(d.value)}>
                  {d.name} — {d.value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <Button
          variant="paint"
          onClick={() =>
            run(skillKey, difficulty === "none" ? null : Number(difficulty), `Teste: ${skillName}`)
          }
        >
          <Dices /> Rolar ({chosen.length})
        </Button>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={() => run("velocidade_reacao", null, "Iniciativa")}
      >
        <Swords /> Rolar iniciativa (Velocidade de Reação)
      </Button>

      {results.length > 0 && (
        <div className="mt-5 animate-fade-up">
          <p className="label-caps mb-2 text-muted-foreground">{title}</p>
          <ol className="divide-y divide-border rounded-md border border-border">
            {results.map((r, i) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="flex items-center gap-3">
                  <span className="tabular w-5 font-display text-muted-foreground">{i + 1}.</span>
                  <span className="font-display text-lg font-semibold uppercase">{r.name}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="tabular text-xs text-muted-foreground">
                    {r.result.dice[0]}+{r.result.dice[1]}+{r.result.modifier}
                  </span>
                  <span className="tabular font-display text-2xl font-bold">{r.result.total}</span>
                  <span
                    className={cn("label-caps w-24 text-right", OUTCOME_CLASS[r.result.outcome])}
                  >
                    {OUTCOME_TEXT[r.result.outcome]}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

function VoiceRequestListener() {
  const [activeRequest, setActiveRequest] = useState<{
    characterId: string;
    characterName: string;
    skillKey: string;
    skillLabel: string;
    question?: string;
    rollTotal?: number;
    rollOutcome?: string;
    dice?: [number, number];
    modifier?: number;
  } | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    const channel = supabase
      .channel("game-voices-gm")
      .on("broadcast", { event: "VOICE_REQUEST" }, (payload) => {
        const data = payload["payload"] as {
          characterId: string;
          characterName: string;
          skillKey: string;
          skillLabel: string;
        };
        setActiveRequest(data);
        toast.info(`🧠 ${data.characterName} chamou a voz de ${data.skillLabel}!`, {
          duration: 9000,
        });
      })
      .on("broadcast", { event: "VOICE_CONSULT" }, (payload) => {
        const data = payload["payload"] as {
          characterId: string;
          characterName: string;
          skillKey: string;
          skillLabel: string;
          question: string;
          dice: [number, number];
          modifier: number;
          total: number;
          outcome: string;
        };
        setActiveRequest({
          characterId: data.characterId,
          characterName: data.characterName,
          skillKey: data.skillKey,
          skillLabel: data.skillLabel,
          question: data.question,
          rollTotal: data.total,
          rollOutcome: data.outcome,
          dice: data.dice,
          modifier: data.modifier,
        });
        toast.info(
          `🧠 ${data.characterName} consultou a voz de ${data.skillLabel} (Rolou ${data.total} • ${data.outcome})!`,
          {
            duration: 12000,
          },
        );
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  if (!activeRequest) return null;

  const handleSend = async () => {
    if (!replyText.trim()) return;
    setIsSending(true);
    try {
      const { error } = await supabase.from("sanity_whispers").insert({
        character_id: activeRequest.characterId,
        skill_key: activeRequest.skillKey,
        skill_name: activeRequest.skillLabel,
        message: replyText.trim(),
      });
      if (error) throw new Error(error.message);
      toast.success(`Monólogo de ${activeRequest.skillLabel} sussurrado para ${activeRequest.characterName}!`);
      setActiveRequest(null);
      setReplyText("");
    } catch (error) {
      toast.error(
        `Não foi possível enviar a resposta da voz: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="rounded-lg border-2 border-primary/80 bg-primary/10 p-4 shadow-lg animate-in fade-in">
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wider text-primary">
          🧠 {activeRequest.question ? "Consulta à perícia:" : "Monólogo sob demanda:"} {activeRequest.skillLabel}
        </span>
        <button
          type="button"
          onClick={() => setActiveRequest(null)}
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="mb-3 space-y-1.5 text-xs text-muted-foreground">
        <p>
          <strong>{activeRequest.characterName}</strong> consultou a voz de{" "}
          <strong className="text-foreground">{activeRequest.skillLabel}</strong>:
        </p>
        {activeRequest.question && (
          <div className="rounded border border-primary/30 bg-background/50 p-2 text-foreground">
            <span className="text-[10px] font-bold uppercase text-primary tracking-wide block mb-0.5">
              Pergunta / Contexto:
            </span>
            <p className="italic">"{activeRequest.question}"</p>
          </div>
        )}
        {typeof activeRequest.rollTotal === "number" && (
          <div className="flex items-center gap-2 text-[11px]">
            <span className="font-semibold text-foreground">
              Resultado da Rolagem: {activeRequest.rollTotal}
            </span>
            {activeRequest.dice && (
              <span className="text-muted-foreground">
                (Dados: {activeRequest.dice[0]}+{activeRequest.dice[1]}
                {typeof activeRequest.modifier === "number" ? ` + ${activeRequest.modifier}` : ""})
              </span>
            )}
            {activeRequest.rollOutcome && (
              <span className="rounded bg-primary/20 px-1.5 py-0.5 font-bold text-primary">
                {activeRequest.rollOutcome}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <Input
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder={`"O ar frio corta os pulmões. Algo está errado..."`}
          className="text-sm italic"
        />
        <Button onClick={handleSend} disabled={isSending || !replyText.trim()} size="sm" variant="paint">
          Sussurrar Resposta
        </Button>
      </div>
    </div>
  );
}

function PartyOverview({ group }: { group: GroupData }) {
  const qc = useQueryClient();
  const [openIds, setOpenIds] = useState<string[]>([]);

  const concederAlivio = async (char: GroupData["characters"][number]) => {
    const cur = char.energia_atual ?? 0;
    const vigorBonus =
      group.skills.find((skill) => skill.character_id === char.id && skill.skill_key === "vigor")
        ?.bonus ?? 0;
    const willBonus =
      group.skills.find((skill) => skill.character_id === char.id && skill.skill_key === "vontade")
        ?.bonus ?? 0;
    const max = maxEnergyFor(char, vigorBonus, willBonus);
    const next = Math.min(cur + 2, max);
    try {
      const { error } = await supabase
        .from("characters")
        .update({ energia_atual: next, energia_maxima: max })
        .eq("id", char.id);
      if (error) throw new Error(error.message);

      await changeSanity(char.id, 1, "vício ou conforto");
      const { error: eventError } = await supabase.from("combat_events").insert({
        character_id: char.id,
        character_name: char.name,
        description: `${char.name} encontrou alívio em seu vício/conforto (+2 Energia: ${next}/${max}).`,
      });
      // A energia já foi salva: falha só no registro não pode parecer falha do alívio.
      if (eventError) {
        console.error("Não foi possível registrar o alívio.", eventError);
        toast.warning("O alívio foi aplicado, mas não entrou no registro.");
      }

      await Promise.all([
        qc.invalidateQueries({ queryKey: ["group"] }),
        qc.invalidateQueries({ queryKey: ["sheet", char.id] }),
      ]);
      toast.success(`Alívio concedido a ${char.name}! Energia: ${next}/${max}`);
    } catch (error) {
      console.error("Não foi possível conceder alívio.", error);
      toast.error(
        `Não foi possível conceder alívio: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    }
  };

  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-bold uppercase">O grupo</h2>
      {group.characters.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border py-10 text-center italic text-muted-foreground">
          Nenhum personagem ainda.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {group.characters.map((c) => {
            const open = openIds.includes(c.id);
            return (
            <li
              key={c.id}
              className="self-start rounded-lg border border-border bg-card p-4 shadow-paint"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <Link
                    to="/personagem/$id"
                    params={{ id: c.id }}
                    className="font-display text-2xl font-bold uppercase leading-none hover:text-primary"
                  >
                    {c.name}
                  </Link>
                  {c.player_name && (
                    <p className="label-caps mt-1 text-muted-foreground">{c.player_name}</p>
                  )}
                </div>
                <div className="flex gap-1">
                  {ATTRIBUTES.map((a) => (
                    <span
                      key={a.key}
                      title={a.name}
                      className={cn(
                        "tabular rounded-sm px-1.5 py-0.5 font-display text-sm font-bold",
                        ATTRIBUTE_THEME[a.key].soft,
                        ATTRIBUTE_THEME[a.key].text,
                      )}
                    >
                      {c[a.key]}
                    </span>
                  ))}
                </div>
              </div>

              <CharacterStatusLine character={c} body={group.body} />
              <Button
                type="button"
                variant="outline"
                className="mt-2 min-h-11 w-full"
                aria-expanded={open}
                aria-controls={`gm-card-${c.id}`}
                onClick={() =>
                  setOpenIds((ids) => (open ? ids.filter((id) => id !== c.id) : [...ids, c.id]))
                }
              >
                <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
                {open ? "Fechar detalhes" : "Abrir detalhes"}
              </Button>

              <div id={`gm-card-${c.id}`} hidden={!open} className="mt-3">
              {/* Vício & Conforto & Sobrevivência */}
              <div className="mb-3 space-y-1.5 rounded border border-border/70 bg-muted/20 p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-400">🚬 Vício:</span>
                  <span className="italic text-muted-foreground">{c.vicio || "Não especificado"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-400">🛋️ Conforto:</span>
                  <span className="italic text-muted-foreground">{c.conforto || "Não especificado"}</span>
                </div>
                <div className="flex items-center justify-between border-t border-border/40 pt-1 text-[11px]">
                  <span>
                    Fome: <strong>{c.hunger_state ?? "satisfeito"}</strong> · Sede: <strong>{c.thirst_state ?? "satisfeito"}</strong>
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 gap-1 border-amber-500/50 text-xs text-amber-300 hover:bg-amber-500/10"
                    onClick={() => concederAlivio(c)}
                  >
                    <Coffee className="size-3.5" /> Alívio (+2 energia, +1 sanidade)
                  </Button>
                </div>
              </div>

              <MasterSanity character={c} />
              <MasterInfection character={c} />
              <BodyMap characterId={c.id} body={group.body} compact />
              <CharacterProgression
                characterId={c.id}
                level={c.level ?? 1}
                skillPoints={c.skill_points ?? 0}
              />
              <MasterCompanion character={c} characters={group.characters} />
              </div>
            </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Resumo do cartão fechado: só o que pede atenção, além da sanidade. */
function CharacterStatusLine({
  character: c,
  body,
}: {
  character: Character;
  body: GroupData["body"];
}) {
  const stage = infectionStage(c);
  const wounds = body.filter((part) => part.character_id === c.id && part.state > 0);
  const serious = wounds.filter((part) => part.state > 1).length;
  const items = [
    c.hunger_state && c.hunger_state !== "satisfeito" ? `Fome: ${c.hunger_state}` : null,
    c.thirst_state && c.thirst_state !== "satisfeito" ? `Sede: ${c.thirst_state}` : null,
    stage ? `Infecção: ${stage.name}` : null,
    `Sanidade ${sanityOf(c)}/${sanityMaxOf(c)}${needsScar(c) ? " (marca pendente)" : ""}`,
    wounds.length > 0
      ? `${wounds.length} ${wounds.length === 1 ? "ferimento" : "ferimentos"}${
          serious > 0 ? ` (${serious} ${serious === 1 ? "grave" : "graves"})` : ""
        }`
      : null,
  ].filter(Boolean);

  return <p className="mt-2 text-sm text-muted-foreground">{items.join(" · ")}</p>;
}

function CharacterProgression({
  characterId,
  level,
  skillPoints,
}: {
  characterId: string;
  level: number;
  skillPoints: number;
}) {
  const qc = useQueryClient();
  const [manualLevel, setManualLevel] = useState(String(level));
  const [manualPoints, setManualPoints] = useState(String(skillPoints));
  const update = useMutation({
    mutationFn: async (values: { level?: number; skill_points?: number }) => {
      // Se o jogador gastou pontos nesse meio-tempo, gravar o total velho devolveria o gasto.
      const { data, error } = await supabase
        .from("characters")
        .update(values)
        .eq("id", characterId)
        .eq("skill_points", skillPoints)
        .select("id");
      if (error) throw error;
      if (data.length === 0) {
        void qc.invalidateQueries({ queryKey: ["group"] });
        throw new Error("os pontos mudaram em outra tela. Conferir o valor atual.");
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["group"] });
      void qc.invalidateQueries({ queryKey: ["characters"] });
      toast.success("Evolução do personagem atualizada.");
    },
    onError: (error) => toast.error(`Não foi possível atualizar a evolução: ${error.message}`),
  });

  useEffect(() => {
    setManualLevel(String(level));
    setManualPoints(String(skillPoints));
  }, [level, skillPoints]);

  const saveManualValues = () => {
    const nextLevel = Number(manualLevel);
    const nextPoints = Number(manualPoints);
    if (
      !Number.isInteger(nextLevel) ||
      nextLevel < 1 ||
      !Number.isInteger(nextPoints) ||
      nextPoints < 0
    ) {
      toast.error("Nível: inteiro, mínimo 1. Pontos: inteiros, mínimo 0.");
      return;
    }
    update.mutate({ level: nextLevel, skill_points: nextPoints });
  };

  return (
    <section className="mt-4 space-y-3 border-t border-border pt-3">
      <div>
        <p className="label-caps text-primary">Gestão de Nível & Evolução</p>
        <p className="font-display text-sm uppercase">
          Nível {level} <span className="text-muted-foreground">·</span> {skillPoints}{" "}
          {skillPoints === 1 ? "ponto disponível" : "pontos disponíveis"}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={update.isPending}
          onClick={() => update.mutate({ level: level + 1, skill_points: skillPoints + 1 })}
        >
          +1 Nível & Ponto
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={update.isPending}
          onClick={() => update.mutate({ skill_points: skillPoints + 1 })}
        >
          +1 Ponto de Perícia
        </Button>
      </div>
      <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        <label className="space-y-1">
          <span className="label-caps text-muted-foreground">Nível</span>
          <Input
            type="number"
            min={1}
            step={1}
            value={manualLevel}
            onChange={(event) => setManualLevel(event.target.value)}
            aria-label="Ajustar nível"
          />
        </label>
        <label className="space-y-1">
          <span className="label-caps text-muted-foreground">Pontos</span>
          <Input
            type="number"
            min={0}
            step={1}
            value={manualPoints}
            onChange={(event) => setManualPoints(event.target.value)}
            aria-label="Ajustar pontos de perícia"
          />
        </label>
        <Button variant="outline" disabled={update.isPending} onClick={saveManualValues}>
          Ajustar
        </Button>
      </div>
    </section>
  );
}

function DifficultyControl({ group }: { group: GroupData }) {
  const qc = useQueryClient();
  const {
    data: settings,
    isLoading: settingsLoading,
    error: settingsError,
  } = useQuery(appSettingsQuery);
  const [target, setTarget] = useState("global");
  const [scope, setScope] = useState("all");
  const modifiers = parseDifficultyModifiers(settings?.difficulty_modifiers);
  const save = useMutation({
    mutationFn: async ({
      key,
      value,
      clear,
    }: {
      key?: string;
      value?: number;
      clear?: boolean;
    }) => {
      const currentSettings = qc.getQueryData(appSettingsQuery.queryKey);
      const next = clear
        ? {}
        : parseDifficultyModifiers(
            currentSettings?.difficulty_modifiers ?? settings?.difficulty_modifiers,
          );
      if (key) {
        if (value === undefined || value === 0) delete next[key];
        else next[key] = value;
      }
      await saveDifficultyModifiers(next);
    },
    onSuccess: (_, variables) => {
      void qc.invalidateQueries({ queryKey: ["app_settings"] });
      toast.success(
        variables.clear
          ? "Todos os modificadores foram removidos."
          : "Dificuldade da mesa atualizada.",
      );
    },
    onError: (error) => toast.error(`Não foi possível salvar a dificuldade: ${error.message}`),
  });

  const getKey = () => {
    if (target === "global") return scope === "all" ? "global" : `all_${scope}`;
    return scope === "all" ? `${target}_all` : `${target}_${scope}`;
  };

  const activeModifiers = Object.entries(modifiers).map(([key, value]) => {
    if (key === "global") return { key, label: "Mesa inteira · todas as rolagens", value };
    if (key.startsWith("all_")) {
      const attribute = ATTRIBUTES.find((item) => item.key === key.slice(4));
      return { key, label: `Mesa inteira · ${attribute?.name ?? key.slice(4)}`, value };
    }
    const [characterId, attributeKey] = key.split("_");
    const character = group.characters.find((item) => item.id === characterId);
    const scopeLabel =
      attributeKey === "all"
        ? "todas as rolagens"
        : (ATTRIBUTES.find((item) => item.key === attributeKey)?.name ?? attributeKey);
    return {
      key,
      label: `${character?.name ?? "Personagem"} · ${scopeLabel}`,
      value,
    };
  });

  const presets = [
    { label: "Normal/Padrão", value: 0 },
    { label: "Fácil", value: -2 },
    { label: "Média", value: 2 },
    { label: "Difícil", value: 4 },
    { label: "Extrema", value: 6 },
  ];

  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-5 shadow-paint">
      <div>
        <p className="label-caps text-primary">Controle da sessão</p>
        <h2 className="text-2xl font-bold uppercase">Dificuldade da Mesa</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Modificador de dificuldade das rolagens selecionadas.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="label-caps text-muted-foreground">Alvo</span>
          <Select value={target} onValueChange={setTarget}>
            <SelectTrigger
              aria-label="Alvo do modificador"
              disabled={settingsLoading || !!settingsError}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="global">Mesa Inteira (Global)</SelectItem>
              {group.characters.map((character) => (
                <SelectItem key={character.id} value={character.id}>
                  {character.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1.5">
          <span className="label-caps text-muted-foreground">Escopo</span>
          <Select value={scope} onValueChange={setScope}>
            <SelectTrigger
              aria-label="Escopo do modificador"
              disabled={settingsLoading || !!settingsError}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as Rolagens</SelectItem>
              {ATTRIBUTES.map((attribute) => (
                <SelectItem key={attribute.key} value={attribute.key}>
                  {attribute.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <Button
            key={preset.label}
            variant={preset.value === 0 ? "outline" : "secondary"}
            disabled={save.isPending || settingsLoading || !!settingsError}
            onClick={() => save.mutate({ key: getKey(), value: preset.value })}
          >
            {preset.label} ({preset.value > 0 ? "+" : ""}
            {preset.value})
          </Button>
        ))}
      </div>
      <div className="border-t border-border pt-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold uppercase">Modificadores ativos</h3>
          <Button
            size="sm"
            variant="ghost"
            disabled={
              activeModifiers.length === 0 || save.isPending || settingsLoading || !!settingsError
            }
            onClick={() => save.mutate({ clear: true })}
          >
            Limpar Todos os Modificadores
          </Button>
        </div>
        {settingsError && (
          <p role="alert" className="mb-2 text-sm text-destructive">
            Não foi possível carregar as configurações de dificuldade: {settingsError.message}
          </p>
        )}
        {activeModifiers.length ? (
          <ul className="space-y-1 text-sm">
            {activeModifiers.map((modifier) => (
              <li key={modifier.key} className="flex justify-between gap-3 text-muted-foreground">
                <span>{modifier.label}</span>
                <span className="font-bold tabular-nums text-foreground">
                  {modifier.value > 0 ? "+" : ""}
                  {modifier.value}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm italic text-muted-foreground">Nenhum modificador ativo.</p>
        )}
      </div>
    </section>
  );
}

function RollFeed() {
  const { data: rolls = [] } = useQuery(rollsQuery);
  const qc = useQueryClient();
  const clear = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("rolls").delete().not("id", "is", null);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rolls"] }),
    onError: () => toast.error("Não foi possível limpar."),
  });

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-paint">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="label-caps text-success">Ao vivo</p>
          <h2 className="text-2xl font-bold uppercase">Rolagens da mesa</h2>
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={rolls.length === 0}
          onClick={() => {
            if (confirm("Apagar o histórico de rolagens?")) clear.mutate();
          }}
        >
          <Eraser /> Limpar
        </Button>
      </div>
      {rolls.length === 0 ? (
        <p className="py-6 text-center text-sm italic text-muted-foreground">
          Nenhuma rolagem registrada.
        </p>
      ) : (
        <ul className="max-h-[480px] space-y-1 overflow-y-auto pr-1 text-sm">
          {rolls.map((r) => (
            <li
              key={r.id}
              className="flex items-center justify-between gap-2 border-b border-border/60 py-1.5"
            >
              <span className="min-w-0">
                <span className="block truncate font-display font-semibold uppercase">
                  {r.character_name || "—"}
                </span>
                <span className="block break-words text-xs text-muted-foreground">
                  {r.label} ·{" "}
                  {new Date(r.created_at).toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </span>
              <span className="flex shrink-0 items-baseline gap-2">
                <span className="tabular text-xs text-muted-foreground">
                  {r.die1}+{r.die2}+{r.modifier}
                </span>
                <span
                  className={cn(
                    "tabular font-display text-xl font-bold",
                    OUTCOME_CLASS[r.outcome as RollOutcome] ?? "",
                  )}
                  title={OUTCOME_TEXT[r.outcome as RollOutcome]}
                >
                  {r.total}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function GmNotes() {
  const { data: notes } = useSuspenseQuery(gmNotesQuery);
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (content: string) => {
      const { error } = await supabase.from("gm_notes").upsert({ id: 1, content });
      if (error) throw error;
    },
    onMutate: (content) => qc.setQueryData(["gm_notes"], content),
    onError: () => toast.error("Não foi possível salvar as notas."),
  });

  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-paint">
      <p className="label-caps text-primary">Sessão</p>
      <h2 className="mb-2 text-2xl font-bold uppercase">Notas do mestre</h2>
      <InlineField
        multiline
        label="Notas do mestre"
        value={notes}
        placeholder="Ganchos, NPCs, pistas, o que aconteceu na última sessão…"
        onSave={(v) => save.mutate(v)}
        className="min-h-40 border-border"
      />
      <p className="mt-1 text-xs text-muted-foreground">Salvamento automático ao sair do campo.</p>
    </section>
  );
}
