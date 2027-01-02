import { useQuery } from "@tanstack/react-query";
import { baseQuery } from "@/lib/base-actions";
import { ChevronDown, Dices, MessageSquare, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { BodyMap } from "@/components/rpg/BodyMap";
import { DiceFace } from "@/components/rpg/DiceFace";
import { PushButton, useEyeLevel, useOneTap } from "@/components/rpg/Eye";
import { SkillIcon } from "@/components/rpg/SkillIcon";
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
import { itemReacts } from "@/lib/infection";
import { cn } from "@/lib/utils";
import { ATTRIBUTE_POOL, attributePoolUsed } from "@/lib/progression";
import { supabase } from "@/integrations/supabase/client";

type Mutations = ReturnType<typeof useSheetMutations>;
type LoggedRoll = RollResult & { id: number; label: string; masterBonus?: number;
  /** Teste que ainda pode ser forçado: a perícia e a dificuldade escolhida. */
  retry?: { skillKey: string; name: string; dc: number };
};

const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

export function SkillsSection({
  sheet,
  mutations,
}: {
  sheet: CharacterSheet;
  mutations: Mutations;
}) {
  const [difficulty, setDifficulty] = useState<string>("none");
  const [openSkill, setOpenSkill] = useState<string | null>(null);
  const [rolls, setRolls] = useState<LoggedRoll[]>([]);
  const { data: appSettings } = useQuery(appSettingsQuery);
  const { data: base } = useQuery(baseQuery);
  const { isMaster } = useMasterAuth();
  const eye = useEyeLevel();
  const { holding, tap } = useOneTap();
  const { character, skills } = sheet;
  const points = character.skill_points ?? 0;

  const bonusOf = (key: string) => skills.find((s) => s.skill_key === key)?.bonus ?? 0;
  const itemsOf = (key: string) =>
    itemBonusFor(
      sheet.backpack.filter((item) => itemReacts(item, character)),
      character.id,
      key,
    );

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
            toast.success(`A voz de ${skillName} foi invocada. O silêncio responde primeiro…`);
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
        toast.error("Não foi possível conectar às vozes. Repetir a ação.");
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
      <div className="min-w-0 space-y-6">
        {/* Celular: dificuldade sempre à mão, sem precisar descer até a mesa de dados */}
        <div className="sticky top-14 z-30 -mx-4 print:hidden flex flex-wrap items-center gap-2 border-b border-border bg-background px-4 py-2 lg:hidden">
          <Select value={difficulty} onValueChange={setDifficulty}>
            <SelectTrigger aria-label="Dificuldade" className="h-11 flex-1">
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
          <Button variant="outline" className="h-11" onClick={() => doRoll("2d6 puro", 0)}>
            <Dices /> 2d6
          </Button>
          {(retry || holding) && <PushButton disabled={holding} onPush={push} />}
        </div>
        <nav className="grid grid-cols-4 gap-2 print:hidden" aria-label="Atributos">
          {ATTRIBUTES.map((attr) => (
            <a
              key={attr.key}
              href={`#attr-${attr.key}`}
              className={cn(
                "rounded-md border px-2 py-1.5 text-center hover:bg-muted",
                ATTRIBUTE_THEME[attr.key].border,
                ATTRIBUTE_THEME[attr.key].panel,
              )}
            >
              <span className={cn("block text-sm font-semibold", ATTRIBUTE_THEME[attr.key].text)}>
                {attr.name}
              </span>
              <span className="tabular font-display text-2xl font-bold">{character[attr.key]}</span>
            </a>
          ))}
        </nav>

        <div className="text-sm text-muted-foreground">
          {points > 0 && (
            <p className="font-semibold text-primary">
              {points === 1 ? "1 ponto de perícia disponível" : `${points} pontos de perícia disponíveis`}
            </p>
          )}
          {isMaster && (
            <p>
              Pontos de atributo: {attributePoolUsed(character)}/{ATTRIBUTE_POOL}, máximo 7 em cada.
            </p>
          )}
        </div>

        {ATTRIBUTES.map((attr) => {
          const attrValue = character[attr.key];
          const theme = ATTRIBUTE_THEME[attr.key];
          return (
            <section
              key={attr.key}
              id={`attr-${attr.key}`}
              className={cn(
                "scroll-mt-32 overflow-hidden rounded-lg border shadow-paint lg:scroll-mt-20",
                theme.border,
                theme.panel,
              )}
            >
              <header
                className={cn(
                  "flex items-center justify-between gap-4 border-b px-4 py-2",
                  theme.border,
                )}
              >
                <h2 className={cn("text-2xl font-bold uppercase", theme.text)}>{attr.name}</h2>
                <span
                  className={cn("tabular font-display text-3xl font-bold", theme.text)}
                  aria-label={`${attr.name}: ${attrValue}`}
                >
                  {attrValue}
                </span>
              </header>

              <ul className="divide-y divide-border">
                {attr.skills.map((skill) => {
                  const bonus = bonusOf(skill.key);
                  const items = itemsOf(skill.key);
                  const total = valueOf(skill.key);
                  // Fome, sede e exaustão: o que sobra depois de base, extras e itens.
                  const state = total - skillTotal(attrValue, bonus) - items;
                  const open = openSkill === skill.key;
                  const saving = mutations.moveSkillPoint.isPending;
                  return (
                    <li key={skill.key}>
                      <div className="flex items-center gap-2 pr-3">
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-controls={`skill-${skill.key}`}
                          onClick={() => setOpenSkill(open ? null : skill.key)}
                          className="print-row flex min-h-14 min-w-0 flex-1 items-center gap-2 py-1.5 pl-3 text-left hover:bg-muted/40"
                        >
                          <SkillIcon
                            skillKey={skill.key}
                            attribute={attr.key}
                            name=""
                            className="h-11 w-9"
                          />
                          <span className="min-w-0 flex-1 text-lg font-semibold leading-tight hyphens-auto [overflow-wrap:anywhere]">
                            {skill.name}
                          </span>
                          {state !== 0 && (
                            <span
                              className={cn(
                                "tabular text-sm font-semibold",
                                state > 0 ? "text-success" : "text-destructive",
                              )}
                              title="Fome, sede, exaustão, ferimentos, sanidade, cicatrizes e melhorias"
                            >
                              {signed(state)}
                            </span>
                          )}
                          <span className="tabular w-7 text-right font-display text-2xl font-bold">
                            {total}
                          </span>
                          <ChevronDown
                            className={cn(
                              "size-4 shrink-0 text-muted-foreground transition-transform",
                              open && "rotate-180",
                            )}
                          />
                        </button>
                        <Button
                          variant={theme.button}
                          size="icon"
                          className="size-11 shrink-0 print:hidden"
                          onClick={() => doRoll(skill.name, total, skill.key)}
                          aria-label={`Rolar ${skill.name}`}
                          title={`Rolar ${skill.name}`}
                        >
                          <Dices />
                        </Button>
                      </div>
                      {open && (
                        <div id={`skill-${skill.key}`} className="space-y-3 px-4 pb-4 pt-1">
                          <p className="leading-relaxed text-muted-foreground">
                            {skill.description}
                          </p>
                          <p className="tabular text-sm">
                            {attr.name} {attrValue}
                            {bonus !== 0 && ` · pontos ${signed(bonus)}`}
                            {items !== 0 && ` · itens ${signed(items)}`}
                            {state !== 0 && ` · estado ${signed(state)}`}
                            {" · "}
                            <b>total {total}</b>
                          </p>
                          {state !== 0 && (
                            <p className="text-sm text-muted-foreground">
                              Estado: fome, sede, cansaço, ferimentos, sanidade, infecção, cicatrizes e
                              melhorias.
                            </p>
                          )}
                          <div className="flex flex-wrap gap-2 print:hidden">
                            {points > 0 && bonus < BONUS_MAX && (
                              <Button
                                variant="paint"
                                className="h-11"
                                disabled={saving}
                                onClick={() =>
                                  mutations.moveSkillPoint.mutate(
                                    { skillKey: skill.key, bonus, points, by: 1 },
                                    {
                                      onSuccess: () =>
                                        toast.success(`${skill.name} subiu de nível!`),
                                    },
                                  )
                                }
                              >
                                <Plus /> Aumentar nível
                              </Button>
                            )}
                            {isMaster && bonus > BONUS_MIN && (
                              <Button
                                variant="outline"
                                className="h-11"
                                disabled={saving}
                                onClick={() =>
                                  mutations.moveSkillPoint.mutate({
                                    skillKey: skill.key,
                                    bonus,
                                    points,
                                    by: -1,
                                  })
                                }
                              >
                                <Minus /> Reduzir nível
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              className="h-11"
                              onClick={() => requestVoice(skill.key, skill.name)}
                            >
                              <MessageSquare /> Chamar a voz interior
                            </Button>
                          </div>
                        </div>
                      )}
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
            <h2 className="text-2xl font-bold uppercase">2d6 + perícia</h2>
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
                Teste de perícia: 2d6 + total.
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
              ? "Estado do membro: amarelo = ferido, vermelho = grave."
              : `Golpes fortes ferem a parte atingida. Curativo e Descanso da Cena melhoram um nível.${
                  base ? " Na Base, um Médico também." : ""
                }`}
          </p>
          <BodyMap characterId={character.id} body={sheet.body} readOnly={!isMaster} />
        </div>
      </aside>
    </div>
  );
}
