import { SideTag } from "@/components/rpg/Sides";
import { formatMoney } from "@/lib/phone";
import type { DilemmaOption, DilemmaResult } from "@/lib/dilemmas";

/** O que uma decisão rendeu, em linhas curtas. */
export function DilemmaResultList({
  result,
  shared,
  itemStatus,
  vote,
}: {
  result: DilemmaResult;
  shared: boolean;
  itemStatus: string;
  /** A opção em que este personagem votou: o lado que conta é o dela. */
  vote: DilemmaOption | undefined;
}) {
  const side = vote ? result.sides[vote.id] : undefined;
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
      {side && (
        <p>
          {shared && vote && vote.text !== result.text && (
            <span className="block text-muted-foreground">Voto deste personagem: {vote.text}</span>
          )}
          <SideTag side={side} /> +1 para o lado da escolha
        </p>
      )}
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
            {shared ? "Segredo de quem votou" : "Segredo do personagem"}
          </p>
          <p className="whitespace-pre-wrap">{result.secret}</p>
        </blockquote>
      )}
      {!side && !lines.length && !result.secret && (
        <p className="text-muted-foreground">Nada muda agora. O mundo vai lembrar.</p>
      )}
    </div>
  );
}
