import { formatMoney } from "@/lib/phone";
import type { DilemmaResult } from "@/lib/dilemmas";

/** O que uma decisão rendeu, em linhas curtas. */
export function DilemmaResultList({
  result,
  shared,
  itemStatus,
}: {
  result: DilemmaResult;
  shared: boolean;
  itemStatus: string;
}) {
  const item = itemStatus === "dismissed" ? null : result.item;
  const lines = [
    result.mark && "1 Marca na ficha",
    result.money > 0 && `Rp ${formatMoney(result.money)}`,
    item &&
      `${item}${shared ? " (para uma pessoa do grupo)" : ""}${itemStatus === "pending" ? ", ainda não entregue" : ""}`,
    result.clue && `Pista nova em Jejak: ${result.clue}`,
  ].filter((line): line is string => !!line);
  return (
    <div className="space-y-2 text-sm [overflow-wrap:anywhere]">
      {lines.length > 0 && (
        <ul className="space-y-1">
          {lines.map((line) => (
            <li key={line} className="font-semibold text-success">
              + {line}
            </li>
          ))}
        </ul>
      )}
      {result.secret && (
        <blockquote className="rounded-md border border-border bg-muted/40 p-3">
          <p className="mb-1 text-xs text-muted-foreground">
            {shared ? "Só quem votou sabe disto" : "Só você sabe disto"}
          </p>
          <p className="whitespace-pre-wrap">{result.secret}</p>
        </blockquote>
      )}
      {!lines.length && !result.secret && (
        <p className="text-muted-foreground">Nada muda agora. O mundo vai lembrar.</p>
      )}
    </div>
  );
}
