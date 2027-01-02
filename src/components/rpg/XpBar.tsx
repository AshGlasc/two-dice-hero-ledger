import { levelCost } from "@/lib/xp";

/** Barra de XP do nível atual. Sem a migração 0053 não aparece. */
export function XpBar({ level, xp }: { level: number | null; xp: number | undefined }) {
  if (xp === undefined) return null;
  const cost = levelCost(level ?? 1);
  return (
    <div className="mt-3">
      <div className="flex justify-between text-sm">
        <span className="label-caps text-primary">Nível {level ?? 1}</span>
        <span className="text-muted-foreground">
          {xp} / {cost} XP
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="XP para o próximo nível"
        aria-valuemin={0}
        aria-valuemax={cost}
        aria-valuenow={Math.min(xp, cost)}
        className="mt-1 h-2.5 overflow-hidden rounded-full border border-border bg-background"
      >
        <div className="h-full bg-primary" style={{ width: `${Math.min(100, (100 * xp) / cost)}%` }} />
      </div>
    </div>
  );
}
