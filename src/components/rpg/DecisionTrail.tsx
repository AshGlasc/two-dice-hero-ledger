import { useQuery } from "@tanstack/react-query";

import { DilemmaResultList } from "@/components/rpg/DilemmaResultList";
import {
  dilemmaVotesQuery,
  isForCharacter,
  MARKS_PER_POINT,
  parseResult,
  playerDilemmasQuery,
} from "@/lib/dilemmas";

/** Rastro: as Marcas e as decisões que este personagem já tomou. */
export function DecisionTrail({ characterId, marks }: { characterId: string; marks: number }) {
  const { data: dilemmas = [] } = useQuery(playerDilemmasQuery);
  const { data: votes = [] } = useQuery(dilemmaVotesQuery);
  const took = new Set(votes.filter((v) => v.character_id === characterId).map((v) => v.dilemma_id));
  const past = dilemmas.filter(
    (d) => d.status === "resolved" && isForCharacter(d, characterId) && took.has(d.id),
  );
  if (!past.length && marks === 0) return null;
  return (
    <div className="mt-3 [overflow-wrap:anywhere] rounded-md border border-border/60 bg-card/60 p-2.5 print:hidden">
      <p className="flex flex-wrap items-center gap-2 px-1 text-sm">
        <span className="font-semibold">Marcas</span>
        <span className="flex gap-1" role="img" aria-label={`${marks} de ${MARKS_PER_POINT} Marcas`}>
          {Array.from({ length: MARKS_PER_POINT }, (_, i) => (
            <span
              key={i}
              className={`size-3 rotate-45 border border-primary ${i < marks ? "bg-primary" : ""}`}
            />
          ))}
        </span>
        <span className="text-muted-foreground">
          {MARKS_PER_POINT} Marcas viram 1 ponto de habilidade
        </span>
      </p>
      {past.length > 0 && (
        <details className="mt-1 px-1">
          <summary className="cursor-pointer text-sm font-semibold">
            Decisões tomadas ({past.length})
          </summary>
          <ul className="mt-2 divide-y divide-border">
            {past.map((d) => {
              const result = parseResult(d.result);
              return (
                <li key={d.id} className="space-y-2 py-3">
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">{d.situation}</p>
                  {result && (
                    <>
                      <p className="font-semibold">{result.text}</p>
                      <DilemmaResultList result={result} shared={d.character_id === null} itemStatus={d.item_status} />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
