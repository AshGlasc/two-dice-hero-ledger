import { Lock, PersonStanding, TrendingUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSheetChange } from "@/hooks/use-sheet-change";
import { lowerTalent, raiseTalent } from "@/lib/fungus-tree-actions";
import type { Character } from "@/lib/rpg-queries";
import {
  hasTalents,
  ROMAN,
  TALENTS,
  TALENT_MAX,
  talentBlock,
  talentCost,
  talentLevel,
} from "@/lib/talents";
import { cn } from "@/lib/utils";

const pointsText = (n: number) => (n === 1 ? "1 ponto" : `${n} pontos`);

/** Ficha: a árvore humana, aberta a todos desde o começo, com ou sem fungo. */
export function TalentTree({ character, isMaster }: { character: Character; isMaster: boolean }) {
  const { busy, change } = useSheetChange(character.id);
  if (!hasTalents(character)) return null;
  const points = character.skill_points ?? 0;

  return (
    <section
      aria-label="Talentos"
      className="space-y-4 rounded-lg border border-border bg-card p-5 shadow-paint print:hidden"
    >
      <div>
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase">
          <PersonStanding className="size-5 text-primary" /> Talentos
        </h2>
        <p className="text-sm text-muted-foreground">
          Todo corpo humano aprende. Cada nível de personagem dá 1 ponto.
        </p>
        <p className="text-sm font-semibold text-primary">
          {points === 1 ? "1 ponto disponível" : `${points} pontos disponíveis`}
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {TALENTS.map((talent) => {
          const level = talentLevel(character, talent.key);
          const block = talentBlock(character, talent.key);
          const cost = talentCost(level);
          const next = `${talent.name} ${ROMAN[level]}`;
          return (
            <li
              key={talent.key}
              className={cn(
                "flex flex-col gap-2 rounded-md border p-3",
                level > 0 ? "border-primary bg-primary/10" : "border-border",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold leading-tight">
                  {talent.name}
                  {level > 0 && ` ${ROMAN[level - 1]}`}
                </p>
                <span
                  className="flex shrink-0 gap-1"
                  role="img"
                  aria-label={`Nível ${level} de ${TALENT_MAX}`}
                >
                  {ROMAN.map((roman, i) => (
                    <span
                      key={roman}
                      className={cn(
                        "size-2.5 rounded-full border border-primary",
                        i < level && "bg-primary",
                      )}
                    />
                  ))}
                </span>
              </div>
              {level > 0 && <p className="text-sm">{talent.levels[level - 1]}</p>}
              <p className="flex-1 text-sm text-muted-foreground">
                {level < TALENT_MAX ? (
                  <>
                    <b>{ROMAN[level]}:</b> {talent.levels[level]}
                  </>
                ) : (
                  <i>{talent.flavor}</i>
                )}
              </p>
              {level < TALENT_MAX &&
                (block ? (
                  <p className="flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground">
                    <Lock className="size-4 shrink-0" /> {block[0]!.toUpperCase() + block.slice(1)}
                  </p>
                ) : (
                  <Button
                    className="h-11"
                    disabled={busy}
                    onClick={() =>
                      confirm(
                        `Aprender ${next} gasta ${pointsText(cost)}. Só o mestre desfaz. Aprender?`,
                      ) &&
                      void change(
                        () => raiseTalent(character.id, talent.key),
                        `Talento aprendido: ${next}.`,
                      )
                    }
                  >
                    <TrendingUp /> Aprender {ROMAN[level]} · {pointsText(cost)}
                  </Button>
                ))}
              {level > 0 && isMaster && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    const back = pointsText(talentCost(level - 1));
                    if (confirm(`Tirar ${talent.name} ${ROMAN[level - 1]} e devolver ${back}?`))
                      void change(
                        () => lowerTalent(character.id, talent.key),
                        `${talent.name} desceu um nível: ${back} de volta.`,
                      );
                  }}
                >
                  Desfazer
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
