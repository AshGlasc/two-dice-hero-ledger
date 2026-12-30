import { Bandage, Droplet, Utensils } from "lucide-react";

import { EyeLine } from "@/components/rpg/Eye";
import { InfectionLine } from "@/components/rpg/Infection";
import { SanityLine } from "@/components/rpg/Sanity";
import { CONDITION_TEXT, conditionEmoji } from "@/lib/combat";
import type { Character } from "@/lib/rpg-queries";
import { cn } from "@/lib/utils";
import { woundSummary, type Wounds } from "@/lib/wounds";

const NEEDS = {
  hunger: { icon: Utensils, amarelo: "Com fome", vermelho: "Desnutrido" },
  thirst: { icon: Droplet, amarelo: "Com sede", vermelho: "Desidratado" },
} as const;

function Meter({
  label,
  value,
  max,
  bar,
}: {
  label: string;
  value: number;
  max: number;
  bar: string;
}) {
  return (
    <div className="min-w-0 flex-1">
      <p className="flex justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">
          {value}/{max}
        </span>
      </p>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        className="mt-1 h-1.5 overflow-hidden rounded-sm bg-muted"
      >
        <div
          className={cn("h-full transition-all", bar)}
          style={{ width: `${Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100))}%` }}
        />
      </div>
    </div>
  );
}

/** Faixa do jogador: energia sempre, PV só quando importa, o resto só quando atrapalha. */
export function PlayerStrip({
  energy,
  energyMax,
  hp,
  hunger,
  thirst,
  wounds,
  character,
  conditions = [],
  shell = false,
}: {
  energy: number;
  energyMax: number;
  hp: { current: number; max: number; shield: number } | null;
  hunger: string | null | undefined;
  thirst: string | null | undefined;
  wounds: Wounds;
  character: Character;
  /** Condições na cena, com o efeito escrito. */
  conditions?: string[];
  /** Casca Viva ainda inteira neste combate. */
  shell?: boolean;
}) {
  const hurt = woundSummary(wounds);
  const current = Math.min(energy, energyMax);
  const needs = [
    { ...NEEDS.hunger, level: hunger },
    { ...NEEDS.thirst, level: thirst },
  ].filter((n) => n.level === "amarelo" || n.level === "vermelho");
  return (
    <section
      aria-label="Estado do personagem"
      className="sticky top-14 z-30 -mx-3 space-y-1.5 border-b border-border bg-background px-3 py-2 print:hidden md:mx-0 md:px-0"
    >
      <div className="flex gap-4">
        {hp && (
          <Meter
            label={hp.shield > 0 ? `PV (+${hp.shield} escudo)` : "PV"}
            value={hp.current}
            max={hp.max}
            bar="bg-destructive"
          />
        )}
        <Meter label="Energia" value={current} max={energyMax} bar="bg-intellect" />
      </div>
      <SanityLine character={character} />
      <InfectionLine character={character} />
      {shell && (
        <p className="text-sm">
          <span className="font-semibold text-primary">Casca Viva inteira</span>
          <span className="text-muted-foreground">: o próximo golpe físico não causa dano</span>
        </p>
      )}
      {conditions.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {conditions.map((name) => (
            <li key={name}>
              <span className="font-semibold text-warning">
                {conditionEmoji(name)} {name}
              </span>
              {CONDITION_TEXT[name] && (
                <span className="text-muted-foreground">: {CONDITION_TEXT[name]}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <EyeLine />
      {(needs.length > 0 || current <= 0 || hurt) && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {hurt && (
            <span className="flex items-center gap-1 text-destructive">
              <Bandage className="size-4 shrink-0" /> Ferimentos: {hurt}
            </span>
          )}
          {needs.map((n) => {
            const severe = n.level === "vermelho";
            return (
              <span
                key={n.amarelo}
                className={cn(
                  "flex items-center gap-1",
                  severe ? "text-destructive" : "text-warning",
                )}
              >
                <n.icon className="size-4" /> {severe ? n.vermelho : n.amarelo}: Físico e Motor{" "}
                {severe ? "−2" : "−1"}
              </span>
            );
          })}
          {current <= 0 && <span className="text-destructive">Exausto: −2 em todos os testes</span>}
        </p>
      )}
    </section>
  );
}
