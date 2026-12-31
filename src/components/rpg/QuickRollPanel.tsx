import { Dices } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { PushButton, useEyeLevel, useOneTap } from "@/components/rpg/Eye";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { ATTRIBUTE_THEME } from "@/lib/attribute-theme";
import { skillValueFor } from "@/lib/combat";
import { appSettingsQuery, applyMasterDifficulty } from "@/lib/difficulty";
import { canPush } from "@/lib/eye";
import { moveEye } from "@/lib/eye-actions";
import { usePlayerCharacterId } from "@/lib/player-character";
import { logRolls } from "@/lib/roll-log";
import { isSilentRoll } from "@/lib/silent-roll";
import type { CombatGroupData } from "@/lib/rpg-queries";
import {
  ATTRIBUTES,
  DIFFICULTIES,
  OUTCOME_CLASS,
  OUTCOME_TEXT,
  roll2d6,
  type RollResult,
} from "@/lib/skills";
import { cn } from "@/lib/utils";

type Result = { name: string; result: RollResult; masterBonus: number };

/**
 * Rolagem rápida: 4 linhas (uma por atributo) com as skills em texto pequeno e a dificuldade.
 * Jogador rola o próprio personagem; o mestre escolhe quem rola (rolagem em grupo).
 */
export function QuickRollPanel({
  group,
  characterId,
  simple = false,
}: {
  group: CombatGroupData;
  characterId?: string;
  /** Tela Agir: botões grandes com as melhores perícias, e as outras a um toque. */
  simple?: boolean;
}) {
  const { isMaster } = useMasterAuth();
  const myId = usePlayerCharacterId();
  const { data: appSettings } = useQuery(appSettingsQuery);
  const [difficulty, setDifficulty] = useState<number | null>(10);
  const [picked, setPicked] = useState<string[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [title, setTitle] = useState("");
  const [showAll, setShowAll] = useState(false);
  // Teste do jogador que falhou e ainda tem a segunda chance.
  const [failed, setFailed] = useState<{ key: string; name: string; dc: number } | null>(null);
  const eye = useEyeLevel();
  const { holding, tap } = useOneTap();

  const rollers = characterId
    ? group.characters.filter((c) => c.id === characterId)
    : isMaster
      ? group.characters.filter((c) => picked.includes(c.id))
      : group.characters.filter((c) => c.id === myId);

  const roll = (key: string, name: string, pushedDc?: number) => {
    if (rollers.length === 0) {
      toast(isMaster ? "Nenhum personagem selecionado para a rolagem." : "Nenhum personagem neste aparelho.");
      return;
    }
    const dc = pushedDc ?? difficulty;
    const rolled = rollers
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
    setTitle(pushedDc ? `${name} (forçando a barra)` : name);
    const only = !isMaster && rolled.length === 1 ? rolled[0] : null;
    const missed = !!only?.result.outcome.includes("failure");
    setFailed(missed && dc !== null && !pushedDc ? { key, name, dc } : null);
    const who = isSilentRoll() ? "alguém" : only?.name;
    void logRolls(
      rolled.map((r) => ({
        characterId: r.id,
        characterName: r.name,
        label:
          rolled.length > 1
            ? `Teste em grupo: ${name}`
            : pushedDc
              ? `${name} (forçando a barra)`
              : name,
        result: r.result,
        skillKey: key,
        ...(r.masterBonus !== 0 ? { masterBonus: r.masterBonus } : {}),
      })),
    ).then(() => {
      // Depois dos dados, para o aviso não estragar o suspense.
      if (missed && pushedDc) void moveEye(1, `${who} forçou a barra e falhou`);
    });
  };

  const resultList = results.length > 0 && (
    <div className="border-t border-border pt-2" aria-live="polite">
      <p className="mb-1 text-muted-foreground">{title}</p>
      <ul className="space-y-0.5">
        {results.map((r) => (
          <li key={r.name} className="flex items-center justify-between gap-2">
            <span className="font-semibold">{r.name}</span>
            <span className="tabular">
              {r.result.dice[0]}+{r.result.dice[1]}+{r.result.modifier} ={" "}
              <b className="text-sm">{r.result.total}</b>{" "}
              <span className={OUTCOME_CLASS[r.result.outcome]}>
                {OUTCOME_TEXT[r.result.outcome]}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {(holding || (failed && canPush(eye))) && (
        <PushButton
          className="mt-2"
          disabled={holding}
          onPush={() => failed && tap(() => roll(failed.key, failed.name, failed.dc))}
        />
      )}
    </div>
  );

  if (simple && rollers[0]) {
    const roller = rollers[0].id;
    const ranked = ATTRIBUTES.flatMap((a) =>
      a.skills.map((s) => ({ ...s, value: skillValueFor(group, roller, s.key), attribute: a.key })),
    );
    const skillButton = (s: (typeof ranked)[number]) => {
      const theme = ATTRIBUTE_THEME[s.attribute];
      return (
        <button
          key={s.key}
          type="button"
          onClick={() => roll(s.key, s.name)}
          className={cn(
            "flex min-h-11 items-center justify-between gap-2 rounded-md border-2 px-3 py-2 text-left hover:brightness-125",
            theme.border,
            theme.panel,
          )}
        >
          <span className="min-w-0 [overflow-wrap:anywhere]">{s.name}</span>
          <b className={cn("tabular-nums", theme.text)}>
            {s.value >= 0 ? "+" : ""}
            {s.value}
          </b>
        </button>
      );
    };
    const shown = showAll ? ranked : [...ranked].sort((a, b) => b.value - a.value).slice(0, 6);
    return (
      <section className="space-y-3 text-sm">
        <label className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">Dificuldade</span>
          <select
            className="h-11 min-w-0 flex-1 rounded-md border border-border bg-card px-2"
            value={difficulty ?? ""}
            onChange={(e) => setDifficulty(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">Livre (o mestre decide)</option>
            {DIFFICULTIES.map((d) => (
              <option key={d.value} value={d.value}>
                {d.name} ({d.value})
              </option>
            ))}
          </select>
        </label>
        <p className="text-muted-foreground">
          {showAll ? "Todas as perícias" : "Melhores perícias"}
        </p>
        {showAll ? (
          ATTRIBUTES.map((a) => (
            <div key={a.key} className="space-y-2">
              <p className={cn("font-bold uppercase", ATTRIBUTE_THEME[a.key].text)}>{a.name}</p>
              <div className="grid grid-cols-2 gap-2">
                {shown.filter((s) => s.attribute === a.key).map(skillButton)}
              </div>
            </div>
          ))
        ) : (
          <div className="grid grid-cols-2 gap-2">{shown.map(skillButton)}</div>
        )}
        <button
          type="button"
          className="min-h-11 text-primary underline-offset-4 hover:underline"
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? "Ver só as melhores" : `Ver as ${ranked.length} perícias`}
        </button>
        {resultList}
      </section>
    );
  }

  return (
    <section className="space-y-2 rounded-lg border border-border bg-card p-3 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <Dices className="size-4 text-primary" />
        <span className="label-caps text-primary">Rolagem rápida</span>
        {!isMaster && rollers[0] && (
          <span className="text-muted-foreground">· {rollers[0].name}</span>
        )}
      </div>

      {isMaster && !characterId && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-muted-foreground">Quem rola:</span>
          {group.characters.map((c) => {
            const on = picked.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setPicked((p) => (on ? p.filter((x) => x !== c.id) : [...p, c.id]))}
                className={cn(
                  "rounded-full border px-2 py-0.5",
                  on
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border text-muted-foreground",
                )}
              >
                {on ? "✓ " : ""}
                {c.name}
              </button>
            );
          })}
          <button
            type="button"
            className="ml-1 underline text-muted-foreground"
            onClick={() =>
              setPicked((p) =>
                p.length === group.characters.length ? [] : group.characters.map((c) => c.id),
              )
            }
          >
            {picked.length === group.characters.length ? "nenhum" : "todos"}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1">
        <span className="text-muted-foreground">Dificuldade:</span>
        <button
          type="button"
          onClick={() => setDifficulty(null)}
          className={cn(
            "rounded border px-1.5 py-0.5",
            difficulty === null ? "border-primary bg-primary/15 text-primary" : "border-border",
          )}
        >
          Livre
        </button>
        {DIFFICULTIES.map((d) => (
          <button
            key={d.value}
            type="button"
            onClick={() => setDifficulty(d.value)}
            className={cn(
              "rounded border px-1.5 py-0.5",
              difficulty === d.value
                ? "border-primary bg-primary/15 text-primary"
                : "border-border",
            )}
            title={`${d.name} — ${d.value}`}
          >
            {d.name} {d.value}
          </button>
        ))}
      </div>

      <div className="space-y-1">
        {ATTRIBUTES.map((a) => {
          const theme = ATTRIBUTE_THEME[a.key];
          return (
            <div key={a.key} className="flex flex-wrap items-center gap-1">
              <span className={cn("w-16 shrink-0 font-bold uppercase", theme.text)}>{a.name}</span>
              {a.skills.map((s) => {
                const value =
                  !isMaster && rollers[0] ? skillValueFor(group, rollers[0].id, s.key) : null;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => roll(s.key, s.name)}
                    className={cn("rounded border px-1.5 py-0.5 hover:bg-muted", theme.border)}
                  >
                    {s.name}
                    {value !== null && <span className="ml-1 font-bold">{value}</span>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {resultList}
    </section>
  );
}
