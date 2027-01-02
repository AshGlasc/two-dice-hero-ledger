import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Minus, Plus, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { CLOCK_SIZES, isFull, parseClock, stepClock, type Clock } from "@/lib/danger-clock";
import { appSettingsQuery } from "@/lib/difficulty";
import { cn } from "@/lib/utils";

function Segments({ clock }: { clock: Clock }) {
  return (
    <div
      role="img"
      aria-label={`${clock.filled} de ${clock.size} segmentos`}
      className="flex w-full gap-1"
    >
      {Array.from({ length: clock.size }, (_, i) => (
        <span
          key={i}
          className={cn(
            "h-3 flex-1 rounded-sm border",
            i < clock.filled ? "border-destructive bg-destructive" : "border-border",
          )}
        />
      ))}
    </div>
  );
}

/**
 * Relógio de perigo. O jogador vê só se o mestre deixar; o mestre tem os botões. Sem a coluna da
 * migração 0052 nada aparece. `canCreate` mostra o formulário quando não há relógio.
 */
export function DangerClock({ isMaster, canCreate }: { isMaster: boolean; canCreate?: boolean }) {
  const qc = useQueryClient();
  const { data: settings } = useQuery(appSettingsQuery);
  const save = useMutation({
    // Em fila: toques seguidos chegam ao banco na ordem.
    scope: { id: "danger_clock" },
    mutationFn: async (next: Clock | null) => {
      const { data, error } = await supabase
        .from("app_settings")
        .update({ danger_clock: next })
        .eq("id", 1)
        .select("id");
      if (error) throw error;
      if (!data.length) throw new Error("sem permissão");
    },
    onMutate: (next) => {
      void qc.cancelQueries({ queryKey: appSettingsQuery.queryKey });
      qc.setQueryData(appSettingsQuery.queryKey, (old) =>
        old ? { ...old, danger_clock: next } : old,
      );
    },
    onError: () => toast.error("O relógio não foi guardado."),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["app_settings"] }),
  });

  if (!settings || !("danger_clock" in settings)) return null;
  const clock = parseClock(settings.danger_clock);
  if (!clock)
    return isMaster && canCreate ? <NewClock onCreate={(next) => save.mutate(next)} /> : null;
  if (!isMaster && !clock.visible) return null;
  const full = isFull(clock);

  return (
    <section
      className={cn(
        "space-y-2 rounded-lg border bg-card p-3 [overflow-wrap:anywhere]",
        full ? "border-2 border-destructive bg-destructive/10" : "border-border",
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold uppercase">{clock.name}</h2>
        <span className="tabular shrink-0 text-sm text-muted-foreground">
          {clock.filled}/{clock.size}
        </span>
      </div>
      <Segments clock={clock} />
      {isMaster && (
        <p className="text-xs text-muted-foreground">
          {clock.visible ? "Os jogadores veem este relógio." : "Escondido dos jogadores."}
        </p>
      )}
      {full && (
        <p
          role="alert"
          className="flex items-center gap-2 font-display text-lg font-bold uppercase text-destructive"
        >
          <TriangleAlert className="size-5" /> O tempo acabou
        </p>
      )}
      {isMaster && (
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1"
            aria-label="Voltar o relógio"
            disabled={clock.filled === 0}
            onClick={() => save.mutate(stepClock(clock, -1))}
          >
            <Minus />
          </Button>
          <Button
            type="button"
            className="min-h-11 flex-[2]"
            aria-label="Avançar o relógio"
            disabled={full}
            onClick={() => save.mutate(stepClock(clock, 1))}
          >
            <Plus />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1"
            aria-pressed={clock.visible}
            aria-label={clock.visible ? "Esconder dos jogadores" : "Mostrar aos jogadores"}
            title={clock.visible ? "Visível aos jogadores" : "Escondido dos jogadores"}
            onClick={() => save.mutate({ ...clock, visible: !clock.visible })}
          >
            {clock.visible ? <Eye /> : <EyeOff />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            aria-label="Apagar o relógio"
            onClick={() => {
              if (confirm(`Apagar o relógio "${clock.name}"?`)) save.mutate(null);
            }}
          >
            <X />
          </Button>
        </div>
      )}
    </section>
  );
}

/** Nome e um toque no número de segmentos. Nasce escondido. */
function NewClock({ onCreate }: { onCreate: (clock: Clock) => void }) {
  const [name, setName] = useState("");
  return (
    <section className="space-y-2 rounded-lg border border-border bg-card p-3">
      <h2 className="font-display text-lg font-bold uppercase">Relógio de perigo</h2>
      <Input
        aria-label="Nome do relógio"
        placeholder="Ex.: A patrulha chega"
        maxLength={60}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="flex gap-2">
        {CLOCK_SIZES.map((size) => (
          <Button
            key={size}
            type="button"
            variant="outline"
            className="min-h-11 flex-1"
            disabled={!name.trim()}
            onClick={() => onCreate({ name: name.trim(), size, filled: 0, visible: false })}
          >
            {size} partes
          </Button>
        ))}
      </div>
    </section>
  );
}
