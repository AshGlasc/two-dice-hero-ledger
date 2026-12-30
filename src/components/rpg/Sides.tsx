import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Flag, Minus, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { monstersQuery, type Character } from "@/lib/rpg-queries";
import {
  asSide,
  groupSides,
  hasSides,
  leadingSide,
  openSide,
  regard,
  REGARD_BONUS,
  sideInfo,
  SIDES,
  sidesOf,
  sideText,
  type SideCount,
  type SideKey,
} from "@/lib/sides";
import { cn } from "@/lib/utils";

/** Etiqueta com a cor e o nome do lado. */
export function SideTag({ side, className }: { side: unknown; className?: string }) {
  const info = sideInfo(side);
  if (!info) return null;
  return (
    <span
      className={cn("inline-flex items-center gap-1 text-sm font-semibold", info.text, className)}
    >
      <Flag className="size-3.5" aria-hidden /> {info.name}
    </span>
  );
}

/** Lado atual e quantas escolhas puxaram para cada um. */
export function SideSummary({ label, count }: { label: string; count: SideCount }) {
  const leader = sideInfo(leadingSide(count));
  const any = SIDES.filter((s) => count[s.key] > 0);
  return (
    <div className="min-w-0 text-sm">
      <p>
        <span className="font-semibold">{label}:</span>{" "}
        <span className={cn("font-semibold", leader?.text ?? "text-muted-foreground")}>
          {sideText(count)}
        </span>
      </p>
      {any.length > 0 && (
        <>
          <div
            className="mt-1 flex h-1.5 max-w-60 gap-0.5 overflow-hidden rounded-full"
            aria-hidden
          >
            {any.map((s) => (
              <span key={s.key} className={s.bar} style={{ flexGrow: count[s.key] }} />
            ))}
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {any.map((s) => `${s.name} ${count[s.key]}`).join(" · ")}
          </p>
        </>
      )}
    </div>
  );
}

/** Mestre: de que lado este NPC está. */
export function SidePicker({
  value,
  disabled,
  onChange,
}: {
  value: unknown;
  disabled?: boolean;
  onChange: (side: SideKey | "") => void;
}) {
  const current = asSide(value);
  return (
    <div role="group" aria-label="Lado" className="flex flex-wrap gap-1.5">
      {[{ key: "" as const, name: "Nenhum", text: "" }, ...SIDES].map((s) => (
        <Button
          key={s.key}
          type="button"
          size="sm"
          variant={current === s.key ? "secondary" : "outline"}
          className={cn("h-11 sm:h-9", s.text, current === s.key && "ring-2 ring-primary")}
          aria-pressed={current === s.key}
          disabled={!!disabled}
          onClick={() => current !== s.key && onChange(s.key)}
        >
          {s.name}
        </Button>
      ))}
    </div>
  );
}

const REGARD_TEXT = {
  1: "gosta do grupo",
  0: "indiferente ao grupo",
  [-1]: "não gosta do grupo",
} as const;
export const regardText = (side: unknown, party: { sides?: unknown }[]) =>
  REGARD_TEXT[regard(side, leadingSide(groupSides(party)))];

/** Mestre: o lado de cada personagem, o do grupo e quem gosta dele. */
export function MasterSides({ characters }: { characters: Character[] }) {
  const qc = useQueryClient();
  const { data: monsters = [] } = useQuery(monstersQuery);
  const running = useRef(false);
  const queue = useRef(new Map<string, number>());
  const [pending, setPending] = useState<Record<string, number>>({});
  if (!characters.some(hasSides)) return null;

  const flush = async () => {
    if (running.current) return;
    running.current = true;
    for (;;) {
      const next = queue.current.entries().next().value;
      if (!next) break;
      const [key, delta] = next;
      queue.current.delete(key);
      const [id, side] = key.split("|") as [string, SideKey];
      const { error } = await supabase.rpc("change_side", {
        _character: id,
        _side: side,
        _delta: delta,
      });
      if (error) toast.error(`Não foi possível mudar o lado: ${error.message}`);
      await Promise.all(
        [["group"], ["characters"], ["combat_group"], ["sheet", id]].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      );
      setPending((all) => ({ ...all, [key]: (all[key] ?? 0) - delta }));
    }
    running.current = false;
  };
  /** Nenhum toque se perde: os que chegam durante a gravação somam e vão juntos na próxima. */
  const change = (id: string, side: SideKey, delta: number) => {
    const key = `${id}|${side}`;
    queue.current.set(key, (queue.current.get(key) ?? 0) + delta);
    setPending((all) => ({ ...all, [key]: (all[key] ?? 0) + delta }));
    void flush();
  };
  const total = groupSides(characters);
  const npcs = monsters
    .filter((m) => asSide(m.side))
    .map((m) => ({ ...m, feels: regard(m.side, leadingSide(total)) }))
    .sort((a, b) => b.feels - a.feels || a.name.localeCompare(b.name));

  return (
    <details className="group/lados rounded-lg border border-border bg-card px-4 py-2 [overflow-wrap:anywhere]">
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2">
        <Flag className="size-5 text-primary" />
        <span className="font-display text-xl font-bold">Lados</span>
        <span className="text-sm text-muted-foreground group-open/lados:hidden">
          Grupo: {sideText(total)}
        </span>
      </summary>
      <div className="space-y-4 pb-3 pt-2">
        <SideSummary label="Grupo" count={total} />
        <ul className="divide-y divide-border">
          {characters.map((c) => {
            const count = sidesOf(c);
            for (const s of SIDES)
              count[s.key] = Math.max(0, count[s.key] + (pending[`${c.id}|${s.key}`] ?? 0));
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <SideSummary label={c.name} count={count} />
                <div className="flex flex-wrap gap-3">
                  {SIDES.map((s) => (
                    <div key={s.key} className="flex items-center gap-1 text-sm">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-11 sm:size-9"
                        disabled={count[s.key] === 0}
                        aria-label={`Tirar 1 de ${s.name} de ${c.name}`}
                        onClick={() => change(c.id, s.key, -1)}
                      >
                        <Minus />
                      </Button>
                      <span className={cn("min-w-20 text-center font-semibold", s.text)}>
                        {s.name} {count[s.key]}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-11 sm:size-9"
                        aria-label={`Somar 1 de ${s.name} para ${c.name}`}
                        onClick={() => change(c.id, s.key, 1)}
                      >
                        <Plus />
                      </Button>
                    </div>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="space-y-1 text-sm">
          <h3 className="font-semibold">Como os NPCs veem o grupo</h3>
          {npcs.length === 0 ? (
            <p className="text-muted-foreground">
              Nenhum NPC tem lado. O lado é marcado na ficha dele, no Bestiário.
            </p>
          ) : (
            <ul className="space-y-1">
              {npcs.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-x-2">
                  <Link
                    to="/bestiario/$id"
                    params={{ id: m.id }}
                    className="font-semibold hover:text-primary"
                  >
                    {m.name}
                  </Link>
                  <SideTag side={m.side} />
                  {openSide(m) && <span className="text-muted-foreground">(aparente)</span>}
                  <span
                    className={
                      m.feels > 0
                        ? "text-success"
                        : m.feels < 0
                          ? "text-destructive"
                          : "text-muted-foreground"
                    }
                  >
                    {REGARD_TEXT[m.feels]}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="text-muted-foreground">
            Em Convencer, vale o lado de quem fala: +{REGARD_BONUS} com o mesmo lado, −
            {REGARD_BONUS} entre soviético e ianque. Personagem sem lado ou dividido responde pelo
            do grupo.
          </p>
        </div>
      </div>
    </details>
  );
}
