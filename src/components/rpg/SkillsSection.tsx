import { useQuery } from "@tanstack/react-query";
import { Dices, MessageSquare, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BodyMap } from "@/components/rpg/BodyMap";
import { DiceFace } from "@/components/rpg/DiceFace";
import { PushButton, useEyeLevel, useOneTap } from "@/components/rpg/Eye";
import { SkillIcon } from "@/components/rpg/SkillIcon";
import { Stepper } from "@/components/rpg/Stepper";
import { Button } from "@/components/ui/button";
import { useMasterAuth } from "@/context/MasterAuthContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { useSheetMutations } from "@/hooks/use-sheet-mutations";
import { ATTRIBUTE_THEME } from "@/lib/attribute-theme";
import {
  appSettingsQuery,
  applyMasterDifficulty,
} from "@/lib/difficulty";
import { canPush } from "@/lib/eye";
import { moveEye } from "@/lib/eye-actions";
import { isSilentRoll } from "@/lib/silent-roll";
import { logRolls } from "@/lib/roll-log";
import type { CharacterSheet } from "@/lib/rpg-queries";
import {
  ATTRIBUTES,
  ATTRIBUTE_MIN,
  BONUS_MAX,
  BONUS_MIN,
  DIFFICULTIES,
  OUTCOME_CLASS,
  OUTCOME_TEXT,
  roll2d6,
  skillTotal,
  type RollResult,
} from "@/lib/skills";
import { itemBonusFor, skillValueFor } from "@/lib/combat";
import { cn } from "@/lib/utils";
import { ATTRIBUTE_POOL, attributeMaxFor, attributePoolUsed } from "@/lib/progression";
import { supabase } from "@/integrations/supabase/client";

type Mutations = ReturnType<typeof useSheetMutations>;
type LoggedRoll = RollResult & { id: number; label: string; masterBonus?: number;
  /** Teste que ainda pode ser forçado: a perícia e a dificuldade escolhida. */
  retry?: { skillKey: string; name: string; dc: number };
};

export function SkillsSection({
  sheet,
  mutations,
}: {
  sheet: CharacterSheet;
  mutations: Mutations;
}) {
  const [difficulty, setDifficulty] = useState<string>("none");
  const [rolls, setRolls] = useState<LoggedRoll[]>([]);
  const { data: appSettings } = useQuery(appSettingsQuery);
  const { isMaster } = useMasterAuth();
  const eye = useEyeLevel();
  const { holding, tap } = useOneTap();
  const { character, skills } = sheet;

  const bonusOf = (key: string) => skills.find((s) => s.skill_key === key)?.bonus ?? 0;
  const itemsOf = (key: string) => itemBonusFor(sheet.backpack, character.id, key);

  const allocateSkillPoint = (skillKey: string, skillName: string, currentBonus: number) => {
    if ((character.skill_points ?? 0) <= 0) {
      toast.error("Nenhum ponto de habilidade disponível.");
      return;
    }
    mutations.upsertSkill.mutate({ skillKey, bonus: currentBonus + 1 });
    mutations.updateCharacter.mutate({ skill_points: (character.skill_points ?? 0) - 1 });
    toast.success(`Ponto atribuído a ${skillName}!`);
  };

  const requestVoice = (skillKey: string, skillName: string) => {
    const channel = supabase.channel("game-voices-gm");
    channel.subscribe((status, error) => {
      if (status === "SUBSCRIBED") {
        void (async () => {
          try {
            const result = await channel.send({
              type: "broadcast",
              event: "VOICE_REQUEST",
              payload: {
                characterId: character.id,
                characterName: character.name,
                skillKey,
                skillLabel: skillName,
              },
            });
            if (result !== "ok") throw new Error(`Realtime retornou ${result}.`);
            toast.success(`Você chamou a voz interior de ${skillName}. Aguarde o mestre...`);
            setTimeout(() => void supabase.removeChannel(channel), 1500);
          } catch (sendError) {
            toast.error(
              `Não foi possível chamar a voz: ${sendError instanceof Error ? sendError.message : "erro desconhecido"}`,
            );
            void supabase.removeChannel(channel);
          }
        })();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.error("Não foi possível abrir o canal de vozes.", error);
        toast.error("Não foi possível conectar às vozes. Tente de novo.");
        void supabase.removeChannel(channel);
      }
    });
  };

  const valueOf = (key: string) =>
    skillValueFor(
      { characters: [character], skills, backpack: sheet.backpack, body: sheet.body },
      character.id,
      key,
    );

  const doRoll = (name: string, modifier: number, skillKey?: string, pushedDc?: number) => {
    const label = pushedDc ? `${name} (forçando a barra)` : name;
    const dc = pushedDc ?? (difficulty === "none" ? null : Number(difficulty));
    const { difficulty: finalDc, masterBonus } = applyMasterDifficulty(
      dc,
      appSettings?.difficulty_modifiers,
      character.id,
      skillKey,
    );
    const result = roll2d6(modifier, finalDc);
    const missed = !isMaster && dc !== null && result.outcome.includes("failure");
    const who = isSilentRoll() ? "alguém" : character.name;
    setRolls((prev) =>
      [
        {
          ...result,
          id: Date.now(),
          label,
          ...(masterBonus !== undefined ? { masterBonus } : {}),
          ...(missed && skillKey && !pushedDc ? { retry: { skillKey, name, dc } } : {}),
        },
        ...prev,
      ].slice(0, 8),
    );
    void logRolls([
      {
        characterId: character.id,
        characterName: character.name,
        label,
        result,
        ...(skillKey ? { skillKey } : {}),
        ...(masterBonus !== 0 ? { masterBonus } : {}),
      },
    ]).then(() => {
      // Depois dos dados, para o aviso não estragar o suspense.
      if (missed && pushedDc) void moveEye(1, `${who} forçou a barra e falhou`);
    });
  };

  const last = rolls[0];
  const retry = canPush(eye) ? last?.retry : undefined;
  const push = () =>
    retry && tap(() => doRoll(retry.name, valueOf(retry.skillKey), retry.skillKey, retry.dc));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {/* Celular: dificuldade sempre à mão, sem precisar descer até a mesa de dados */}
        <div className="sticky top-14 z-30 -mx-4 flex flex-wrap items-center gap-2 border-b border-border bg-background px-4 py-2 lg:hidden">
          <Select value={difficulty} onValueChange={setDifficulty}>
            <SelectTrigger aria-label="Dificuldade" className="h-9 flex-1">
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
          <Button variant="outline" size="sm" onClick={() => doRoll("2d6 puro", 0)}>
            <Dices /> 2d6
          </Button>
          {(retry || holding) && <PushButton disabled={holding} onPush={push} />}
        </div>
        <nav className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Atributos">
          {ATTRIBUTES.map((attr) => {
            const theme = ATTRIBUTE_THEME[attr.key];
            return (
              <a
                key={attr.key}
                href={`#attr-${attr.key}`}
                className={cn(
                  "rounded-md border px-3 py-2 transition-colors hover:bg-muted",
                  theme.border,
                  theme.panel,
                )}
              >
                <span className={cn("label-caps", theme.text)}>{attr.name}</span>
                <span className="tabular block font-display text-3xl font-bold">
                  {character[attr.key]}
                </span>
              </a>
            );
          })}
        </nav>

        <p className="text-sm text-muted-foreground">
          Pontos de atributo: {attributePoolUsed(character)}/{ATTRIBUTE_POOL} · máximo 7 em cada
        </p>
        <p className="text-sm text-muted-foreground">
          Atributos base são definidos na criação. Cada ponto de level-up permite +1 em uma perícia.
          Pontos disponíveis: {character.skill_points ?? 0}.
        </p>

        {ATTRIBUTES.map((attr) => {
          const attrValue = character[attr.key];
          const theme = ATTRIBUTE_THEME[attr.key];
          return (
            <section
              key={attr.key}
              id={`attr-${attr.key}`}
              className={cn(
                "scroll-mt-20 overflow-hidden rounded-lg border shadow-paint",
                theme.border,
                theme.panel,
              )}
            >
              <header
                className={cn(
                  "flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4",
                  theme.border,
                )}
              >
                <div>
                  <p className={cn("label-caps", theme.text)}>Atributo</p>
                  <h2 className={cn("text-4xl font-bold uppercase", theme.text)}>{attr.name}</h2>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="label-caps text-muted-foreground">Pontos</span>
                  <Stepper
                    size="lg"
                    label={attr.name}
                    value={attrValue}
                    min={ATTRIBUTE_MIN}
                    max={Math.max(attrValue, attributeMaxFor(character, attr.key))}
                    disabled
                    onChange={() => undefined}
                  />
                </div>
              </header>

              <ul className="divide-y divide-border">
                {attr.skills.map((skill) => {
                  const bonus = bonusOf(skill.key);
                  const items = itemsOf(skill.key);
                  const total = valueOf(skill.key);
                  // Fome, sede e exaustão: o que sobra depois de base, extras e itens.
                  const penalty = total - skillTotal(attrValue, bonus) - items;
                  return (
                    <li
                      key={skill.key}
                      className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 px-4 py-4 md:grid-cols-[auto_1fr_auto_auto_auto] md:px-5"
                    >
                      <SkillIcon skillKey={skill.key} attribute={attr.key} name={skill.name} />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xl font-semibold uppercase text-foreground">
                            {skill.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => requestVoice(skill.key, skill.name)}
                            title={`Chamar voz interior de ${skill.name}`}
                            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-primary transition-colors"
                          >
                            <MessageSquare className="size-4" />
                          </button>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted-foreground md:line-clamp-none">
                          {skill.description}
                        </p>
                      </div>
                      <div className="col-span-2 flex items-center justify-between gap-4 md:col-span-1">
                        <div className="text-center">
                          <p className="label-caps text-muted-foreground">Base</p>
                          <p
                            className={cn("tabular font-display text-lg font-semibold", theme.text)}
                          >
                            {attrValue}
                          </p>
                          {items !== 0 && (
                            <p
                              className="text-[10px] font-bold text-success"
                              title="Bônus dos itens da mochila"
                            >
                              {items > 0 ? "+" : ""}
                              {items} itens
                            </p>
                          )}
                          {penalty !== 0 && (
                            <p
                              className={cn(
                                "text-[10px] font-bold",
                                penalty > 0 ? "text-success" : "text-destructive",
                              )}
                              title="Fome, sede, exaustão, ferimentos, sanidade e cicatrizes"
                            >
                              {penalty > 0 ? "+" : ""}
                              {penalty} estado
                            </p>
                          )}
                        </div>
                        <div className="text-center">
                          <p className="label-caps text-muted-foreground">Extra</p>
                          <Stepper
                            label={`pontos extras de ${skill.name}`}
                            value={bonus}
                            min={BONUS_MIN}
                            max={BONUS_MAX}
                            decreaseDisabled={!isMaster}
                            increaseDisabled={
                              ((character.skill_points ?? 0) <= 0 ||
                                mutations.updateCharacter.isPending ||
                                mutations.upsertSkill.isPending)
                            }
                            onChange={(v) => {
                              if (v === bonus + 1) {
                                allocateSkillPoint(skill.key, skill.name, bonus);
                              } else if (isMaster && v === bonus - 1) {
                                // Mestre desfaz um ponto e devolve para a reserva.
                                mutations.setSkillBonus.mutate({ skillKey: skill.key, bonus: v });
                                mutations.updateCharacter.mutate({
                                  skill_points: (character.skill_points ?? 0) + 1,
                                });
                              }
                            }}
                          />
                        </div>
                        <div className="text-center md:hidden">
                          <p className="label-caps text-muted-foreground">Total</p>
                          <p className="tabular font-display text-3xl font-bold">{total}</p>
                        </div>
                        <Button
                          variant={theme.button}
                          className="md:hidden"
                          onClick={() => doRoll(skill.name, total, skill.key)}
                        >
                          <Dices /> Rolar
                        </Button>
                      </div>
                      <div className="hidden text-center md:block">
                        <p className="label-caps text-muted-foreground">Total</p>
                        <p className="tabular font-display text-3xl font-bold text-foreground">
                          {total}
                        </p>
                      </div>
                      <Button
                        variant={theme.button}
                        className="hidden md:inline-flex"
                        onClick={() => doRoll(skill.name, total, skill.key)}
                        aria-label={`Rolar ${skill.name}`}
                      >
                        <Dices /> Rolar
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <aside className="h-fit space-y-6 lg:sticky lg:top-20">
        <div className="hidden space-y-4 rounded-lg border border-border bg-card p-5 shadow-paint lg:block">
          <div>
            <p className="label-caps text-primary">Mesa de dados</p>
            <h2 className="text-2xl font-bold uppercase">2d6 + skill</h2>
          </div>

          <div className="space-y-1.5">
            <span className="label-caps text-muted-foreground">Dificuldade</span>
            <Select value={difficulty} onValueChange={setDifficulty}>
              <SelectTrigger aria-label="Dificuldade">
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
          </div>

          <div className="rounded-md border border-dashed border-border bg-muted/50 p-4">
            {last ? (
              <div key={last.id} className="animate-fade-up space-y-3 text-center">
                <p className="label-caps text-muted-foreground">{last.label}</p>
                <div className="flex justify-center gap-3">
                  <DiceFace value={last.dice[0]} />
                  <DiceFace value={last.dice[1]} />
                </div>
                <p className="tabular text-sm text-muted-foreground">
                  {last.dice[0]} + {last.dice[1]} + {last.modifier}
                </p>
                <p className="tabular font-display text-6xl font-bold leading-none">{last.total}</p>
                <p className={cn("label-caps text-sm", OUTCOME_CLASS[last.outcome])}>
                  {OUTCOME_TEXT[last.outcome]}
                  {last.difficulty !== null && ` (precisa ${last.difficulty})`}
                </p>
                {(retry || holding) && (
                  <PushButton className="hidden lg:flex" disabled={holding} onPush={push} />
                )}
              </div>
            ) : (
              <p className="py-8 text-center text-sm italic text-muted-foreground">
                Escolha uma skill e role os dados.
              </p>
            )}
          </div>

          <Button variant="outline" className="w-full" onClick={() => doRoll("2d6 puro", 0)}>
            <Dices /> Rolar 2d6 puro
          </Button>

          {rolls.length > 1 && (
            <div>
              <p className="label-caps mb-2 text-muted-foreground">Últimas rolagens</p>
              <ul className="space-y-1 text-sm">
                {rolls.slice(1).map((r) => (
                  <li
                    key={r.id}
                    className="flex justify-between gap-2 border-b border-border/60 py-1"
                  >
                    <span className="truncate">{r.label}</span>
                    <span
                      className={cn("tabular font-display font-semibold", OUTCOME_CLASS[r.outcome])}
                    >
                      {r.total}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-border bg-card p-5 shadow-paint">
          <p className="label-caps text-primary">Corpo</p>
          <h2 className="mb-1 text-2xl font-bold uppercase">Ferimentos</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            {isMaster
              ? "Clique num membro: amarelo = ferido, vermelho = grave, de novo = normal."
              : "Golpes fortes ferem a parte atingida. Curativo e Descanso da Cena melhoram um nível."}
          </p>
          <BodyMap characterId={character.id} body={sheet.body} readOnly={!isMaster} />
        </div>
      </aside>
    </div>
  );
}
