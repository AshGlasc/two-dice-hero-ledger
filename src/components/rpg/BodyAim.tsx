import type { ReactNode } from "react";

import { SHAPES } from "@/components/rpg/BodyMap";
import { bodyTargetDefenseModifier, type BodyTarget } from "@/lib/combat";
import { cn } from "@/lib/utils";
import { partEffects, partOfTarget, woundName, type Wounds } from "@/lib/wounds";

export type AimShape = "human" | "insect" | null;

const HUMAN: Partial<Record<BodyTarget, ReactNode>> = {
  head: SHAPES.cabeca,
  torso: SHAPES.tronco,
  right_arm: SHAPES.braco_dir,
  left_arm: SHAPES.braco_esq,
  right_leg: SHAPES.perna_dir,
  left_leg: SHAPES.perna_esq,
};

/** Visto de cima: asas e patas da frente contam como braços; as de trás, como pernas. */
const INSECT: Partial<Record<BodyTarget, ReactNode>> = {
  left_leg: (
    <path d="M44 128 L10 158 L14 164 L48 138 Z M76 128 L110 158 L106 164 L72 138 Z M46 150 L18 206 L25 209 L52 160 Z M74 150 L102 206 L95 209 L68 160 Z" />
  ),
  left_arm: <path d="M48 72 L6 58 L4 112 L46 104 Z M72 72 L114 58 L116 112 L74 104 Z" />,
  torso: <path d="M46 62 Q60 54 74 62 L78 110 Q84 160 60 204 Q36 160 42 110 Z" />,
  head: (
    <path d="M44 50 Q44 26 60 26 Q76 26 76 50 Q60 60 44 50 Z M50 30 L36 6 L40 4 L55 27 Z M70 30 L84 6 L80 4 L65 27 Z" />
  ),
};

const DOT = ["bg-muted-foreground/40", "bg-warning", "bg-destructive"];
const FILL = ["fill-muted", "fill-warning/70", "fill-destructive/70"];

/** Onde mirar: toque na silhueta ou no nome da parte. */
export function BodyAim({
  options,
  value,
  onChange,
  wounds,
  shape,
  isMonster,
  harmless,
}: {
  options: { target: BodyTarget; label: string }[];
  value: BodyTarget;
  onChange: (target: BodyTarget) => void;
  wounds: Wounds;
  shape: AimShape;
  isMonster: boolean;
  /** Ataque mental ou sem dano: não abre ferimento. */
  harmless: boolean;
}) {
  const shapes = shape === "insect" ? INSECT : shape === "human" ? HUMAN : null;
  const level = (target: BodyTarget) => wounds[partOfTarget(target)] ?? 0;
  const effects = partEffects(partOfTarget(value), isMonster);
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        {shapes && (
          // Quem usa teclado ou leitor de tela escolhe pela lista ao lado, que tem as mesmas partes.
          <svg viewBox="0 0 120 232" className="h-52 w-auto shrink-0" aria-hidden="true">
            {options.map(({ target }) => {
              const drawing = shapes[target];
              if (!drawing) return null;
              return (
                <g
                  key={target}
                  data-part={target}
                  onClick={() => onChange(target)}
                  className={cn(
                    "cursor-pointer transition-colors",
                    target === value
                      ? "fill-primary stroke-foreground stroke-2"
                      : cn(
                          "stroke-border stroke-[1.5] hover:stroke-foreground",
                          FILL[level(target)],
                        ),
                  )}
                >
                  {drawing}
                </g>
              );
            })}
          </svg>
        )}
        <div className="grid min-w-0 flex-1 gap-1" role="group" aria-label="Onde mirar">
          {options.map(({ target, label }) => {
            const harder = bodyTargetDefenseModifier(target);
            const wound = level(target);
            return (
              <button
                key={target}
                type="button"
                aria-pressed={target === value}
                onClick={() => onChange(target)}
                className={cn(
                  "flex min-h-9 items-center gap-2 rounded-md border px-2 py-1 text-left text-sm",
                  target === value ? "border-primary bg-primary/10" : "border-border",
                )}
              >
                <span className={cn("size-2.5 shrink-0 rounded-full", DOT[wound])} />
                <span className="min-w-0 flex-1">
                  {label}
                  {wound > 0 && (
                    <span className={wound === 2 ? "text-destructive" : "text-warning"}>
                      {" · "}
                      {woundName(wound)}
                    </span>
                  )}
                </span>
                {harder > 0 && (
                  <span className="text-xs text-muted-foreground">difícil +{harder}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {harmless
          ? "Este ataque não fere o corpo."
          : `Golpe forte: ${effects.hurt}. Grave: ${effects.severe}.`}
        {value === "head" && !harmless ? " Acerto crítico causa +6 de dano, em vez de +3." : ""}
      </p>
    </div>
  );
}
