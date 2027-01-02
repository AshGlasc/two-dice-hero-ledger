import { XpBar } from "@/components/rpg/XpBar";
import { ClassTags } from "@/components/rpg/ClassTags";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { Backpack, Brain, ChevronDown, Printer, Skull, Swords, Trash2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AttacksSection } from "@/components/rpg/AttacksSection";
import { DecisionTrail } from "@/components/rpg/DecisionTrail";
import { AvatarUpload } from "@/components/rpg/AvatarUpload";
import { CompanionCard } from "@/components/rpg/Companion";
import { FungusTree } from "@/components/rpg/FungusTree";
import { TalentTree } from "@/components/rpg/TalentTree";
import { BackpackSection } from "@/components/rpg/BackpackSection";
import { PlayerStrip } from "@/components/rpg/PlayerStrip";
import { SetPinDialog } from "@/components/rpg/CharacterPinDialogs";
import { InlineField } from "@/components/rpg/InlineField";
import { MoneyField } from "@/components/rpg/MoneyField";
import { InfectionLine } from "@/components/rpg/Infection";
import { SanityLine, ScarList } from "@/components/rpg/Sanity";
import { SheetSecret } from "@/components/rpg/Secret";
import { SkillsSection } from "@/components/rpg/SkillsSection";
import { Stepper } from "@/components/rpg/Stepper";
import { WeaponsSection } from "@/components/rpg/WeaponsSection";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { useSheetMutations } from "@/hooks/use-sheet-mutations";
import { supabase } from "@/integrations/supabase/client";
import { clearPlayerCharacterId, getPlayerCharacterId } from "@/lib/player-character";
import { combatQuery, sheetQuery } from "@/lib/rpg-queries";
import { maxEnergyFor } from "@/lib/survival";
import { isDead } from "@/lib/downed";
import { reviveHost } from "@/lib/infection-actions";
import { infectionOf, isFungusFree, MONSTER_STAGE } from "@/lib/infection";
import { cn } from "@/lib/utils";
import { characterWounds } from "@/lib/wounds";

const TABS = ["ficha", "armas", "mochila"] as const;
type SheetTab = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/personagem/$id")({
  // A Mochila do menu do jogador abre a ficha direto nesta aba.
  validateSearch: (search: Record<string, unknown>): { aba?: SheetTab } => {
    // "ataques" era uma aba separada: links antigos caem em Armas e ataques.
    const wanted = search["aba"] === "ataques" ? "armas" : search["aba"];
    const aba = TABS.find((tab) => tab === wanted);
    return aba && aba !== "ficha" ? { aba } : {};
  },
  loader: async ({ context, params }) => {
    const sheet = await context.queryClient.ensureQueryData(sheetQuery(params.id));
    if (!sheet) throw notFound();
    return { name: sheet.character.name };
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} — Ficha de personagem` : "Ficha de personagem";
    return {
      meta: [
        { title },
        {
          name: "description",
          content: "Atributos, skills, arsenal e mochila deste personagem.",
        },
        { property: "og:title", content: title },
        {
          property: "og:description",
          content: "Atributos, skills, arsenal e mochila deste personagem.",
        },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  notFoundComponent: () => (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-5xl font-bold uppercase">Ficha não encontrada</h1>
      <p className="text-muted-foreground">Esse personagem não existe ou foi apagado.</p>
      <Button asChild variant="paint">
        <Link to="/">Voltar ao arquivo</Link>
      </Button>
    </main>
  ),
  component: CharacterPage,
});

function CharacterPage() {
  const { id } = Route.useParams();
  const { aba: tab = "ficha" } = Route.useSearch();
  const [aboutChoice, setAboutOpen] = useState<boolean | null>(null);
  const { data: sheet } = useSuspenseQuery(sheetQuery(id));
  const mutations = useSheetMutations(id);
  const { data: combat } = useQuery(combatQuery);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { isMaster, isLoading: masterAuthLoading } = useMasterAuth();
  const [playerCharacterId, setPlayerCharacterId] = useState<string | null>(null);
  const ownsCharacter = playerCharacterId === id;
  const characterVigor = sheet?.skills.find((skill) => skill.skill_key === "vigor")?.bonus ?? 0;
  const characterWill = sheet?.skills.find((skill) => skill.skill_key === "vontade")?.bonus ?? 0;
  const energyMax = sheet
    ? maxEnergyFor(sheet.character, characterVigor, characterWill)
    : 10;
  const energyCurrent = Math.min(sheet?.character.energia_atual ?? 10, energyMax);

  useEffect(() => {
    const ownerId = getPlayerCharacterId();
    setPlayerCharacterId(ownerId);
    if (!masterAuthLoading && !isMaster && ownerId !== id) {
      toast.error('Ficha de outro jogador. Acesso por "Entrar com PIN" na página inicial.');
      navigate({ to: "/" });
    }
  }, [id, isMaster, masterAuthLoading, navigate, playerCharacterId]);

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("characters").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: async () => {
      if (getPlayerCharacterId() === id) {
        clearPlayerCharacterId();
      }
      await qc.invalidateQueries({ queryKey: ["characters"] });
      toast.success("Personagem apagado.");
      navigate({ to: "/" });
    },
    onError: () => toast.error("Não foi possível apagar."),
  });

  if (!sheet) return null;
  if (!isMaster && (!ownsCharacter || masterAuthLoading)) return null;
  const { character } = sheet;
  const aboutOpen = aboutChoice ?? isMaster;
  /** Para o jogador, a Mochila é uma tela própria, sem o topo da ficha. */
  const backpackView = !isMaster && tab === "mochila";
  const fighter = combat?.combatants.find((x) => x.character_id === id);
  const needsCare = (level: string | null | undefined) => isMaster || (level ?? "satisfeito") !== "satisfeito";
  const updateSurvival = (patch: { hunger_state?: string; thirst_state?: string }) => {
    const nextCharacter = { ...character, ...patch };
    const nextMax = maxEnergyFor(nextCharacter, characterVigor, characterWill);
    mutations.updateCharacter.mutate({
      ...patch,
      energia_atual: Math.min(character.energia_atual, nextMax),
      energia_maxima: nextMax,
    });
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-8 print:p-2 print:max-w-none">
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          html, body { background: #fff !important; color: #111 !important; }
          main { max-width: none !important; padding: 0 !important; }
          nav, header.sticky, .print\\:hidden, button:not(.print\\:inline):not(.print-row) { display: none !important; }
          [role="tablist"] { display: none !important; }
          [role="tabpanel"], [role="tabpanel"][hidden] {
            display: block !important;
            break-inside: avoid-page;
          }
          [role="dialog"], [data-radix-popper-content-wrapper] { display: none !important; }
          .shadow-paint, .shadow-sm { box-shadow: none !important; }
          .border-border { border-color: #cbd5e1 !important; }
          section[id^="attr-"] { background: #fff !important; }
          .bg-card { background: #fff !important; border: 1px solid #cbd5e1 !important; }
          * { color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      {backpackView && (
        <>
          <PlayerStrip
            energy={energyCurrent}
            energyMax={energyMax}
            hp={
              fighter &&
              (combat?.state.active || (fighter.hp_current ?? 0) < (fighter.hp_max ?? 0))
                ? {
                    current: fighter.hp_current ?? 0,
                    max: fighter.hp_max ?? 0,
                    shield: fighter.temporary_shield,
                  }
                : null
            }
            hunger={character.hunger_state}
            thirst={character.thirst_state}
            wounds={characterWounds(sheet.body, id)}
            character={character}
          />
          <h1 className="mb-6 mt-3 text-4xl font-bold uppercase print:hidden">Mochila</h1>
        </>
      )}

      {character.died_at && (
        <div
          role="status"
          className="mb-3 flex flex-wrap items-center gap-3 rounded-md border border-destructive bg-destructive/10 p-3"
        >
          <Skull className="size-5 text-destructive" />
          <span className="font-display text-xl font-bold uppercase text-destructive">
            {infectionOf(character) === MONSTER_STAGE ? "Tomado pelo fungo" : "Morto"}
          </span>
          <span className="text-sm text-muted-foreground">
            {infectionOf(character) === MONSTER_STAGE
              ? "O corpo anda. Quem morava nele, não."
              : "A história continua sem este personagem."}
          </span>
          {/* Em cena, quem desfaz é o Combate: lá o corpo também precisa levantar. */}
          {isMaster && !(fighter && isDead(fighter)) && (
            <Button
              variant="outline"
              className="ml-auto h-11 print:hidden"
              onClick={() => {
                if (confirm(`Trazer ${character.name} de volta à vida?`))
                  void reviveHost(id)
                    .then(() =>
                      Promise.all(
                        [["sheet", id], ["characters"], ["group"], ["combat_group"]].map(
                          (queryKey) => qc.invalidateQueries({ queryKey }),
                        ),
                      ),
                    )
                    .catch((error: Error) =>
                      toast.error(`Não foi possível desfazer a morte: ${error.message}`),
                    );
              }}
            >
              Trazer de volta
            </Button>
          )}
        </div>
      )}

      {!backpackView && !isMaster && (
        <div className="mb-3 print:hidden">
          <SanityLine character={character} />
          <InfectionLine character={character} />
        </div>
      )}

      <header
        className={cn(
          "mb-6 border-b border-border pb-4 print:border-b-2 print:pb-4",
          backpackView && "hidden print:block",
        )}
      >
        <div className="flex items-center gap-4 md:gap-6">
          <AvatarUpload
            src={character.avatar_url}
            name={character.name}
            onChange={(v) => mutations.updateCharacter.mutate({ avatar_url: v })}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {(character.skill_points ?? 0) > 0 && (
                <Badge
                  variant="outline"
                  className="border-primary/60 bg-primary/20 text-sm font-semibold text-primary print:hidden"
                >
                  {character.skill_points}{" "}
                  {character.skill_points === 1 ? "ponto" : "pontos"} de perícia
                </Badge>
              )}
              {isFungusFree(character) && <Badge variant="outline">Sem Fungo</Badge>}
              <ClassTags character={character} />
            </div>
            <InlineField
              label="Nome do personagem"
              value={character.name}
              required
              onSave={(v) => mutations.updateCharacter.mutate({ name: v })}
              className="h-auto px-1 font-display text-4xl font-bold uppercase leading-none md:text-7xl"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 print:hidden">
          <MoneyField
            value={character.money}
            canEdit={isMaster}
            onSave={(v) => mutations.updateCharacter.mutate({ money: v })}
          />
          <span className="text-sm text-muted-foreground">Nível {character.level ?? 1}</span>
          {!character.pin_hash && (
            <>
              <SetPinDialog characterId={character.id} hasPin={false} />
              <span className="text-xs text-muted-foreground">
                O PIN libera esta ficha em outros aparelhos.
              </span>
            </>
          )}
        </div>
        <XpBar level={character.level} xp={character.xp} />
        <button
          type="button"
          className="mt-3 flex min-h-11 items-center gap-2 px-1 font-semibold text-muted-foreground hover:text-foreground print:hidden"
          aria-expanded={aboutOpen}
          aria-controls="sobre-o-personagem"
          onClick={() => setAboutOpen(!aboutOpen)}
        >
          Sobre o personagem
          <ChevronDown className={cn("size-4 transition-transform", aboutOpen && "rotate-180")} />
        </button>
        <div id="sobre-o-personagem" className={cn(!aboutOpen && "hidden print:block")}>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="label-caps px-1 text-muted-foreground">Jogador</span>
            <InlineField
              label="Jogador"
              value={character.player_name}
              placeholder="Nome do jogador"
              onSave={(v) => mutations.updateCharacter.mutate({ player_name: v })}
              className="px-1"
            />
          </label>
          <label className="block">
            <span className="label-caps px-1 text-muted-foreground">Conceito</span>
            <InlineField
              label="Conceito"
              value={character.concept}
              placeholder="Ex.: Detetive amnésico"
              onSave={(v) => mutations.updateCharacter.mutate({ concept: v })}
              className="px-1 italic"
            />
          </label>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <label className="block rounded-md border border-border/60 bg-card/60 p-2.5">
            <span className="label-caps px-1 text-amber-500 font-semibold">🚬 Vício</span>
            <InlineField
              label="Vício"
              value={character.vicio ?? ""}
              placeholder="Ex.: Cigarros Astra, café amargo..."
              onSave={(v) => mutations.updateCharacter.mutate({ vicio: v })}
              className="px-1 italic text-sm"
            />
          </label>
          <label className="block rounded-md border border-border/60 bg-card/60 p-2.5">
            <span className="label-caps px-1 text-emerald-500 font-semibold">🛋️ Conforto</span>
            <InlineField
              label="Conforto"
              value={character.conforto ?? ""}
              placeholder="Ex.: Música lo-fi, foto amassada..."
              onSave={(v) => mutations.updateCharacter.mutate({ conforto: v })}
              className="px-1 italic text-sm"
            />
          </label>
        </div>
        <ScarList character={character} />
        <DecisionTrail character={character} />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="gap-2 border-border/80 text-xs font-semibold text-muted-foreground hover:text-foreground">
            <Link to="/">
              <Users className="size-3.5" /> Trocar personagem
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="gap-2 border-border/80 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <Printer className="size-3.5" /> Imprimir / PDF
          </Button>
          {character.pin_hash && <SetPinDialog characterId={character.id} hasPin />}
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 /> Apagar ficha
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Apagar {character.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                A ficha, as armas e a mochila serão apagadas para sempre.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => remove.mutate()}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Apagar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
        </div>
      </header>

      <div className={cn("mb-6 grid gap-3 md:grid-cols-3 print:hidden", backpackView && "hidden")}>
      <SurvivalStatusBars
        hunger={character.hunger_state ?? "satisfeito"}
        thirst={character.thirst_state ?? "satisfeito"}
        editable={isMaster}
        show={needsCare}
        onHungerChange={(hunger_state) => updateSurvival({ hunger_state })}
        onThirstChange={(thirst_state) => updateSurvival({ thirst_state })}
      />

      <EnergyBar
        current={energyCurrent}
        max={energyMax}
        editable={isMaster}
        onChange={(energia_atual) =>
          mutations.updateCharacter.mutate({ energia_atual, energia_maxima: energyMax })
        }
      />
      </div>

      {!backpackView && <SheetSecret characterId={id} />}

      <Tabs
        value={tab}
        onValueChange={(value) => {
          const next = TABS.find((entry) => entry === value);
          void navigate({
            to: "/personagem/$id",
            params: { id },
            search: next && next !== "ficha" ? { aba: next } : {},
            replace: true,
            resetScroll: false,
          });
        }}
      >
        <TabsList className={cn("mb-6 grid h-auto w-full grid-cols-2 gap-1 sm:inline-flex rounded-md border border-border bg-card p-1 sm:w-auto", backpackView && "hidden sm:hidden")}>
          <TabsTrigger
            value="ficha"
            className="min-h-11 text-base font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <Brain className="mr-1.5 size-4" /> Perícias
          </TabsTrigger>
          <TabsTrigger
            value="armas"
            className="min-h-11 text-base font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <Swords className="mr-1.5 size-4" /> Armas e ataques
          </TabsTrigger>
          {isMaster && (
          <TabsTrigger
            value="mochila"
            className="min-h-11 text-base font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
          >
            <Backpack className="mr-1.5 size-4" /> Mochila ({sheet.backpack.length})
          </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="ficha" className="space-y-6">
          <SkillsSection sheet={sheet} mutations={mutations} />
          <TalentTree character={character} isMaster={isMaster} />
          <FungusTree character={character} isMaster={isMaster} />
          <CompanionCard character={character} />
          <section className="rounded-lg border border-border bg-card p-5 shadow-paint">
            <p className="label-caps mb-2 text-muted-foreground">Anotações</p>
            <InlineField
              multiline
              label="Anotações do personagem"
              value={character.notes}
              placeholder="História, pistas, pensamentos internalizados…"
              onSave={(v) => mutations.updateCharacter.mutate({ notes: v })}
            />
          </section>
        </TabsContent>
        <TabsContent value="armas" className="space-y-8">
          <WeaponsSection
            sheet={sheet}
            mutations={mutations}
            fighting={!combat || (!!fighter && combat.state.active)}
          />
          <AttacksSection sheet={sheet} mutations={mutations} />
        </TabsContent>
        <TabsContent value="mochila">
          <BackpackSection sheet={sheet} mutations={mutations} />
        </TabsContent>
      </Tabs>
    </main>
  );
}

const SURVIVAL = {
  hunger: {
    title: "Fome",
    levels: { satisfeito: "Alimentado", amarelo: "Faminto", vermelho: "Desnutrido" },
  },
  thirst: {
    title: "Sede",
    levels: { satisfeito: "Hidratado", amarelo: "Com sede", vermelho: "Desidratado" },
  },
} as const;
type SurvivalLevel = keyof (typeof SURVIVAL)["hunger"]["levels"];
const LEVEL_STYLE: Record<SurvivalLevel, string> = {
  satisfeito: "text-success",
  amarelo: "text-warning",
  vermelho: "text-destructive",
};
const LEVEL_EFFECT: Record<SurvivalLevel, string> = {
  satisfeito: "Sem penalidade",
  amarelo: "−1 em energia, Físico e Motor",
  vermelho: "−2 em energia, Físico e Motor",
};

function SurvivalStatusBars({
  hunger,
  thirst,
  editable,
  show,
  onHungerChange,
  onThirstChange,
}: {
  hunger: string;
  thirst: string;
  editable: boolean;
  /** Para o jogador, fome e sede só aparecem quando atrapalham. */
  show: (level: string) => boolean;
  onHungerChange: (v: string) => void;
  onThirstChange: (v: string) => void;
}) {
  const rows = [
    { ...SURVIVAL.hunger, value: hunger, change: onHungerChange },
    { ...SURVIVAL.thirst, value: thirst, change: onThirstChange },
  ];
  return (
    <>
      {rows.filter((row) => show(row.value)).map((row) => {
        const level: SurvivalLevel = row.value in row.levels ? (row.value as SurvivalLevel) : "vermelho";
        return (
          <section key={row.title} className="rounded-md border border-border bg-card p-3">
            <h2 className="text-sm text-muted-foreground">{row.title}</h2>
            {editable ? (
              <select
                className={cn("mt-1 h-9 w-full rounded-sm border border-border bg-background px-2 font-semibold", LEVEL_STYLE[level])}
                value={level}
                onChange={(e) => row.change(e.target.value)}
                aria-label={row.title}
              >
                {Object.entries(row.levels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              <p className={cn("font-display text-2xl font-bold", LEVEL_STYLE[level])}>{row.levels[level]}</p>
            )}
            <p className="mt-1 text-sm text-muted-foreground">{LEVEL_EFFECT[level]}</p>
          </section>
        );
      })}
    </>
  );
}

function EnergyBar({
  current,
  max,
  editable,
  onChange,
}: {
  current: number;
  max: number;
  /** O jogador só vê: a energia dele muda pelo que ele faz no jogo. */
  editable: boolean;
  onChange: (value: number) => void;
}) {
  const percent = Math.max(0, Math.min(100, (current / Math.max(1, max)) * 100));
  return (
    <section className="rounded-md border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm text-muted-foreground">Energia</h2>
          <p className="font-display text-2xl font-bold tabular-nums">
            {current}/{max}
          </p>
        </div>
        {editable && (
          <Stepper label="energia" value={current} min={0} max={max} onChange={onChange} />
        )}
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-sm bg-background"
        role="progressbar"
        aria-label="Energia atual"
        aria-valuenow={current}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div className="h-full bg-intellect transition-all" style={{ width: `${percent}%` }} />
      </div>
      {current === 0 && <p className="mt-1 text-sm text-destructive">Exausto: −2 em todos os testes</p>}
    </section>
  );
}
