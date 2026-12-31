import type { ReactNode } from "react";

import { SHAPES } from "@/components/rpg/BodyMap";
import { bodyTargetDefenseModifier, type BodyTarget } from "@/lib/combat";
import { cn } from "@/lib/utils";
import { partEffects, partOfTarget, woundName, type Wounds } from "@/lib/wounds";

export type AimShape = "human" | "beast" | "insect" | "whale" | "fungus" | null;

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

/** Do fundo para a frente: a cabeça fica por cima. */
const WHALE: Partial<Record<BodyTarget, ReactNode>> = {
  right_leg: (
    <path d="M62 116 Q30 98 26 60 Q8 50 4 18 Q24 22 34 42 Q46 24 70 26 Q64 50 44 60 Q50 80 74 82 Z" />
  ),
  left_leg: (
    <path d="M64 118 L62 170 Q62 178 70 178 L88 178 Q94 178 92 170 L94 128 Z M100 132 L102 164 Q102 170 108 170 L120 170 Q126 170 124 164 L126 132 Z" />
  ),
  torso: <path d="M52 100 Q74 58 128 46 Q196 40 206 104 Q200 148 140 148 Q76 148 52 100 Z" />,
  left_arm: (
    <path d="M126 112 Q136 98 154 108 Q164 126 160 172 Q160 182 150 182 L130 182 Q120 182 122 172 Z M190 116 Q204 104 214 118 Q220 140 218 172 Q218 182 209 182 L195 182 Q186 182 188 172 Z" />
  ),
  head: <path d="M128 72 Q126 20 178 16 Q230 20 228 72 Q226 122 178 124 Q130 122 128 72 Z" />,
};

/** Listras, rosto e flor: enfeite por cima das partes, não recebe toque. */
const WHALE_DETAILS = (
  <g className="pointer-events-none" strokeLinecap="round">
    <path
      className="fill-none stroke-background/80"
      strokeWidth="5"
      d="M76 80 Q80 98 74 114 M94 66 Q100 92 94 122 M112 56 Q118 80 113 104 M36 62 L46 56 M42 84 L56 76 M66 144 L80 148 M64 160 L78 162 M130 134 L146 138 M129 152 L144 155 M204 136 L216 134 M204 152 L217 150 M178 18 L178 36 M160 21 L165 36 M196 21 L191 36 M132 56 L144 60 M224 56 L212 60"
    />
    <path
      className="fill-foreground/15"
      d="M136 82 Q178 66 220 82 Q214 120 178 121 Q142 120 136 82 Z"
    />
    <path className="fill-none stroke-background" strokeWidth="2.5" d="M146 84 Q178 100 210 84" />
    <g className="fill-foreground stroke-background" strokeWidth="1.5">
      <ellipse cx="160" cy="58" rx="9" ry="7" />
      <ellipse cx="196" cy="58" rx="9" ry="7" />
      <ellipse cx="178" cy="93" rx="8" ry="9" />
    </g>
    <ellipse className="fill-background/25" cx="180" cy="96" rx="4" ry="5" />
    <circle className="fill-background" cx="161" cy="58" r="4" />
    <circle className="fill-background" cx="195" cy="58" r="4" />
    <path
      className="fill-none stroke-foreground"
      strokeWidth="2"
      d="M152 54 L145 49 M155 51 L150 44 M160 50 L158 43 M204 54 L211 49 M201 51 L206 44 M196 50 L198 43"
    />
    <g className="fill-pink-300 stroke-background" strokeWidth="1">
      {[0, 60, 120, 180, 240, 300].map((turn) => (
        <ellipse key={turn} cx="136" cy="19" rx="5" ry="9" transform={`rotate(${turn} 136 28)`} />
      ))}
      <circle className="fill-amber-300" cx="136" cy="28" r="5" />
    </g>
  </g>
);

/** De lado; a cauda conta junto com as patas traseiras. */
const BEAST: Partial<Record<BodyTarget, ReactNode>> = {
  left_leg: (
    <path d="M150 112 L150 172 Q150 180 158 180 L172 180 L170 118 Z M178 108 L184 172 Q185 180 194 180 L206 180 L202 102 Z M188 82 Q224 86 214 40 Q212 32 220 30 Q234 34 232 66 Q228 108 192 106 Z" />
  ),
  left_arm: (
    <path d="M80 112 L72 172 Q71 180 80 180 L94 180 L104 118 Z M108 118 L104 172 Q103 180 112 180 L126 180 L130 118 Z" />
  ),
  torso: <path d="M70 92 Q96 62 148 66 Q200 68 202 102 Q200 136 138 138 Q76 140 70 92 Z" />,
  head: (
    <path d="M26 56 L22 24 L46 42 Q58 38 70 42 L94 24 L90 58 Q100 100 58 106 Q16 100 26 56 Z" />
  ),
};

/** Tentáculos (e partes sem região própria) contam como alvo geral. */
const FUNGUS: Partial<Record<BodyTarget, ReactNode>> = {
  general: (
    <path d="M88 112 Q44 88 40 128 Q38 148 12 142 Q34 166 54 144 Q52 118 90 134 Z M148 112 Q192 88 196 128 Q198 148 224 142 Q202 166 182 144 Q184 118 146 134 Z" />
  ),
  left_leg: (
    <path d="M94 150 Q88 170 56 182 L78 182 Q96 176 104 166 L100 184 L116 184 L118 168 L126 184 L142 184 L132 166 Q146 178 180 182 Q150 170 142 150 Z" />
  ),
  torso: <path d="M88 82 Q118 74 148 82 Q140 120 152 160 Q118 174 84 160 Q96 120 88 82 Z" />,
  head: <path d="M34 82 Q38 10 118 8 Q198 10 202 82 Q160 98 118 92 Q76 98 34 82 Z" />,
};

/** Rosto e pintas por cima, sem receber toque. */
const BEAST_DETAILS = (
  <g className="pointer-events-none" strokeLinecap="round">
    <g className="fill-foreground stroke-background">
      <circle cx="44" cy="68" r="5" />
      <circle cx="72" cy="68" r="5" />
      <ellipse cx="58" cy="84" rx="7" ry="5" />
    </g>
    <path className="fill-none stroke-foreground stroke-2" d="M48 92 Q58 102 68 92" />
  </g>
);

const FUNGUS_DETAILS = (
  <g className="pointer-events-none" strokeLinecap="round">
    <g className="fill-background/60 stroke-none">
      <ellipse cx="72" cy="50" rx="11" ry="8" />
      <ellipse cx="120" cy="30" rx="9" ry="7" />
      <ellipse cx="166" cy="54" rx="12" ry="9" />
    </g>
    <g className="fill-foreground stroke-background">
      <circle cx="106" cy="116" r="5" />
      <circle cx="130" cy="116" r="5" />
    </g>
    <path className="fill-none stroke-foreground stroke-2" d="M108 130 Q118 139 128 130" />
  </g>
);

/** Silhuetas largas, desenhadas do fundo para a frente. */
const WIDE = {
  beast: { shapes: BEAST, details: BEAST_DETAILS },
  fungus: { shapes: FUNGUS, details: FUNGUS_DETAILS },
  whale: { shapes: WHALE, details: WHALE_DETAILS },
};

/** A baleia-tigre inteira, só para ver na ficha. */
export function WhaleBody({
  className,
  hidden = [],
  behind,
  front,
}: {
  className?: string;
  /** Partes tiradas da anatomia: ficam só no contorno. */
  hidden?: BodyTarget[];
  /** Partes a mais, desenhadas atrás e na frente do corpo. */
  behind?: ReactNode;
  front?: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 236 188"
      className={cn("w-full fill-primary/70 stroke-foreground/60 stroke-[1.5]", className)}
      role="img"
      aria-label="Corpo da baleia-tigre"
    >
      {behind}
      {(Object.keys(WHALE) as BodyTarget[]).map((target) =>
        hidden.includes(target) ? (
          <g key={target} className="fill-card stroke-border">
            {WHALE[target]}
          </g>
        ) : (
          <g key={target}>
            <g className="fill-card">{WHALE[target]}</g>
            {WHALE[target]}
          </g>
        ),
      )}
      {!hidden.includes("head") && WHALE_DETAILS}
      {front}
    </svg>
  );
}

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
  const wide = shape === "whale" || shape === "beast" || shape === "fungus" ? WIDE[shape] : null;
  const shapes = wide ? wide.shapes : shape === "insect" ? INSECT : shape === "human" ? HUMAN : null;
  const level = (target: BodyTarget) => wounds[partOfTarget(target)] ?? 0;
  const effects = partEffects(partOfTarget(value), isMonster);
  return (
    <div className="space-y-2">
      <div className={cn("flex gap-3", wide ? "flex-col" : "items-center")}>
        {shapes && (
          // Quem usa teclado ou leitor de tela escolhe pela lista ao lado, que tem as mesmas partes.
          <svg
            viewBox={wide ? "0 0 236 188" : "0 0 120 232"}
            className={cn("shrink-0", wide ? "mx-auto w-full max-w-72" : "h-52 w-auto")}
            aria-hidden="true"
          >
            {(wide
              ? (Object.keys(wide.shapes) as BodyTarget[])
              : options.map((o) => o.target)
            ).map((target) => {
              const drawing = shapes[target];
              if (!drawing) return null;
              // Parte que o mestre tirou da lista continua no desenho, só não dá para mirar.
              if (!options.some((o) => o.target === target))
                return (
                  <g key={target} className="fill-card stroke-border">
                    {drawing}
                  </g>
                );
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
                  {/* Fundo opaco: nas silhuetas largas as partes se cruzam. */}
                  {wide && <g className="fill-card">{drawing}</g>}
                  {drawing}
                </g>
              );
            })}
            {wide?.details}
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
