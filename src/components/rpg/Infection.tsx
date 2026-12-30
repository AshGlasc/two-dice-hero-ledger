import { Biohazard, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  hasInfection,
  INFECTION_MAX,
  MONSTER_STAGE,
  infectionEffect,
  infectionOf,
  infectionStage,
  isFungusFree,
} from "@/lib/infection";
import { changeInfection, setFungus } from "@/lib/infection-actions";
import { cn } from "@/lib/utils";
import type { Character } from "@/lib/rpg-queries";

/** Linha da faixa do jogador: só existe para quem está infectado. */
export function InfectionLine({ character }: { character: Character }) {
  const stage = infectionStage(character);
  if (!stage) return null;
  const value = infectionOf(character);
  return (
    <p className="text-sm text-destructive">
      <span className="font-semibold">
        <Biohazard className="mr-1 inline size-4" />
        Infectado, {stage.name}
      </span>{" "}
      <span className="text-muted-foreground">
        {stage.text} {infectionEffect(character)}.{" "}
        {character.died_at
          ? ""
          : value < INFECTION_MAX
            ? "Só um antifúngico cura."
            : value === INFECTION_MAX
              ? "Só um antifúngico cura. A próxima contaminação é o fim."
              : ""}
      </span>
    </p>
  );
}

/** Painel do mestre: estágio da infecção e o fungo que o personagem carrega. */
export function MasterInfection({ character }: { character: Character }) {
  const [busy, setBusy] = useState(false);
  if (!hasInfection(character)) return null;
  const value = infectionOf(character);
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast.error(`Não foi possível gravar: ${(error as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-3 space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Infecção</span>
        <span
          className={cn(
            "first-letter:uppercase",
            value > 0 ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {infectionStage(character)?.name ?? "Limpo"}
        </span>
        <span className="ml-auto flex gap-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy || value === 0 || !!character.died_at}
            aria-label={`Recuar a infecção de ${character.name}`}
            onClick={() => void run(() => changeInfection(character.id, -1))}
          >
            <Minus className="size-3.5" /> Recuar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy || value === MONSTER_STAGE || !!character.died_at}
            aria-label={`Avançar a infecção de ${character.name}`}
            onClick={() => {
              if (
                value === INFECTION_MAX &&
                !confirm(
                  `Contaminação total. No próximo estágio ${character.name} se perde e o corpo levanta como inimigo. Avançar?`,
                )
              )
                return;
              void run(async () => {
                if (!(await changeInfection(character.id, 1)))
                  toast("Nada mudou. O estágio Monstro só existe depois da migração 0039.");
              });
            }}
          >
            <Plus className="size-3.5" /> Avançar
          </Button>
        </span>
      </div>
      {value > 0 && <p className="text-muted-foreground">{infectionEffect(character)}</p>}
      <label className="flex items-center gap-2">
        <span className="font-semibold">Fungo</span>
        <select
          className="h-9 min-w-0 flex-1 rounded-md border border-border bg-card px-2"
          disabled={busy}
          value={isFungusFree(character) ? "none" : "base"}
          onChange={(e) =>
            void run(() => setFungus(character.id, e.target.value as "base" | "none"))
          }
        >
          <option value="base">Nicles Base</option>
          <option value="none">Sem Fungo (+20% de PV e sanidade)</option>
        </select>
      </label>
    </div>
  );
}
