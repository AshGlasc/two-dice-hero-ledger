import type { ReactNode } from "react";

import { WhaleBody } from "@/components/rpg/BodyAim";
import type { BodyTarget } from "@/lib/combat";
import {
  MONSTER_BODY_PART_OPTIONS,
  MONSTER_BODY_PRESETS,
  monsterBodyLabel,
  monsterBodyType,
  type MonsterBodyType,
} from "@/lib/monster-body";
import { cn } from "@/lib/utils";

type Part = (typeof MONSTER_BODY_PART_OPTIONS)[number];
type Point = [number, number];
type Oval = { x: number; y: number; rx: number; ry: number };
type Pair = [[Point, Point], [Point, Point]];

/** Onde cada parte encaixa em cada tipo de corpo (quadro de 236 x 188). */
type Rig = {
  head: Oval;
  torso: Oval;
  chest: Oval;
  belly: Oval;
  cap: { x: number; y: number; w: number; h: number };
  leftArm: [Point, Point];
  rightArm: [Point, Point];
  leftLeg: [Point, Point];
  rightLeg: [Point, Point];
  front: Pair;
  hind: Pair;
  tail: Point;
  wing: Point;
  tentacle: Point;
  root: Point;
};

const oval = (x: number, y: number, rx: number, ry: number): Oval => ({ x, y, rx, ry });

const HUMAN: Rig = {
  head: oval(118, 44, 28, 27),
  torso: oval(118, 104, 28, 38),
  chest: oval(118, 90, 20, 14),
  belly: oval(118, 120, 18, 16),
  cap: { x: 118, y: 30, w: 44, h: 28 },
  leftArm: [
    [140, 88],
    [176, 130],
  ],
  rightArm: [
    [96, 88],
    [60, 130],
  ],
  leftLeg: [
    [130, 132],
    [140, 176],
  ],
  rightLeg: [
    [106, 132],
    [96, 176],
  ],
  front: [
    [
      [98, 112],
      [72, 166],
    ],
    [
      [138, 112],
      [164, 166],
    ],
  ],
  hind: [
    [
      [100, 130],
      [58, 176],
    ],
    [
      [136, 130],
      [178, 176],
    ],
  ],
  tail: [136, 130],
  wing: [118, 92],
  tentacle: [118, 126],
  root: [118, 138],
};

/** De lado, olhando para a esquerda. */
const BEAST: Rig = {
  head: oval(58, 72, 32, 30),
  torso: oval(134, 104, 60, 36),
  chest: oval(106, 100, 26, 26),
  belly: oval(144, 120, 34, 16),
  cap: { x: 58, y: 54, w: 48, h: 30 },
  leftArm: [
    [108, 100],
    [76, 148],
  ],
  rightArm: [
    [132, 100],
    [118, 152],
  ],
  leftLeg: [
    [178, 114],
    [204, 176],
  ],
  rightLeg: [
    [150, 120],
    [146, 176],
  ],
  front: [
    [
      [96, 118],
      [82, 176],
    ],
    [
      [118, 122],
      [108, 176],
    ],
  ],
  hind: [
    [
      [158, 122],
      [162, 176],
    ],
    [
      [178, 116],
      [190, 176],
    ],
  ],
  tail: [188, 94],
  wing: [134, 82],
  tentacle: [146, 126],
  root: [134, 136],
};

/** Visto de cima. */
const INSECT: Rig = {
  head: oval(118, 44, 26, 23),
  torso: oval(118, 110, 22, 46),
  chest: oval(118, 86, 24, 22),
  belly: oval(118, 138, 32, 40),
  cap: { x: 118, y: 30, w: 42, h: 26 },
  leftArm: [
    [136, 80],
    [200, 108],
  ],
  rightArm: [
    [100, 80],
    [36, 108],
  ],
  leftLeg: [
    [134, 110],
    [190, 152],
  ],
  rightLeg: [
    [102, 110],
    [46, 152],
  ],
  front: [
    [
      [102, 76],
      [52, 66],
    ],
    [
      [134, 76],
      [184, 66],
    ],
  ],
  hind: [
    [
      [100, 128],
      [60, 180],
    ],
    [
      [136, 128],
      [176, 180],
    ],
  ],
  tail: [130, 168],
  wing: [118, 88],
  tentacle: [118, 148],
  root: [118, 162],
};

const FUNGUS: Rig = {
  head: oval(118, 106, 30, 27),
  torso: oval(118, 116, 34, 48),
  chest: oval(118, 108, 24, 18),
  belly: oval(118, 140, 24, 18),
  cap: { x: 118, y: 80, w: 78, h: 74 },
  leftArm: [
    [146, 108],
    [190, 140],
  ],
  rightArm: [
    [90, 108],
    [46, 140],
  ],
  leftLeg: [
    [134, 154],
    [146, 178],
  ],
  rightLeg: [
    [102, 154],
    [90, 178],
  ],
  front: [
    [
      [96, 138],
      [74, 176],
    ],
    [
      [140, 138],
      [162, 176],
    ],
  ],
  hind: [
    [
      [92, 150],
      [52, 176],
    ],
    [
      [144, 150],
      [184, 176],
    ],
  ],
  tail: [144, 146],
  wing: [118, 108],
  tentacle: [118, 126],
  root: [118, 156],
};

const CUSTOM: Rig = {
  ...HUMAN,
  head: oval(118, 58, 32, 30),
  torso: oval(118, 114, 42, 36),
  chest: oval(118, 102, 28, 16),
  belly: oval(118, 130, 28, 16),
  cap: { x: 118, y: 40, w: 50, h: 34 },
};

/** Só para as partes a mais que a baleia-tigre ganhar. */
const WHALE: Rig = {
  ...HUMAN,
  head: oval(178, 66, 48, 48),
  torso: oval(112, 102, 56, 40),
  chest: oval(116, 94, 24, 18),
  belly: oval(110, 128, 34, 14),
  cap: { x: 178, y: 32, w: 46, h: 30 },
  leftArm: [
    [150, 118],
    [228, 150],
  ],
  rightArm: [
    [96, 108],
    [24, 138],
  ],
  leftLeg: [
    [124, 140],
    [150, 182],
  ],
  rightLeg: [
    [86, 136],
    [44, 176],
  ],
  wing: [110, 66],
  tentacle: [104, 134],
  root: [110, 146],
};

const RIGS: Record<MonsterBodyType, Rig> = {
  human: HUMAN,
  beast: BEAST,
  insect: INSECT,
  fungus: FUNGUS,
  whale: WHALE,
  custom: CUSTOM,
};

/** Membro, cauda, tentáculo ou raiz: um traço grosso com contorno. */
function Limb({
  d,
  width,
  ghost,
  foot,
}: {
  d: string;
  width: number;
  ghost: boolean;
  foot?: Point | undefined;
}) {
  const paw = foot && { cx: foot[0], cy: foot[1], rx: width * 0.75, ry: width * 0.55 };
  return (
    <g strokeLinecap="round">
      <path
        d={d}
        className={cn("fill-none", ghost ? "stroke-border" : "stroke-foreground/60")}
        strokeWidth={width + 3}
        strokeDasharray={ghost ? "3 6" : undefined}
      />
      <path d={d} className="fill-none stroke-card" strokeWidth={width} />
      {!ghost && <path d={d} className="fill-none stroke-primary/70" strokeWidth={width} />}
      {paw && !ghost && (
        <>
          <ellipse {...paw} className="fill-card stroke-none" />
          <ellipse {...paw} />
        </>
      )}
    </g>
  );
}

/** Forma cheia, com fundo opaco para as partes poderem se cruzar. */
function Blob({ d, ghost }: { d: string; ghost: boolean }) {
  return ghost ? (
    <path d={d} className="fill-none stroke-border" strokeDasharray="4 4" />
  ) : (
    <>
      <path d={d} className="fill-card stroke-none" />
      <path d={d} />
    </>
  );
}

const ovalPath = ({ x, y, rx, ry }: Oval) =>
  `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;

/** Dobra no meio, como joelho ou cotovelo. */
const bent = ([[x1, y1], [x2, y2]]: [Point, Point]) => `M${x1} ${y1} Q${x2} ${y1} ${x2} ${y2}`;

function Face({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g strokeLinecap="round">
      {[-1, 1].map((side) => (
        <g key={side}>
          <circle
            className="fill-foreground stroke-background"
            cx={x + side * r * 0.42}
            cy={y - r * 0.12}
            r={r * 0.22}
          />
          <circle
            className="fill-background stroke-none"
            cx={x + side * r * 0.42 + r * 0.07}
            cy={y - r * 0.2}
            r={r * 0.08}
          />
          <ellipse
            className="fill-pink-300/70 stroke-none"
            cx={x + side * r * 0.68}
            cy={y + r * 0.22}
            rx={r * 0.16}
            ry={r * 0.1}
          />
        </g>
      ))}
      <path
        className="fill-none stroke-foreground stroke-2"
        d={`M${x - r * 0.28} ${y + r * 0.3} Q${x} ${y + r * 0.58} ${x + r * 0.28} ${y + r * 0.3}`}
      />
    </g>
  );
}

/** Uma parte conhecida no encaixe do corpo; `ghost` é a parte tirada da anatomia. */
function drawPart(part: Part, rig: Rig, ghost: boolean): ReactNode {
  const { head, cap } = rig;
  const limb = (ends: [Point, Point], width: number) => (
    <Limb d={bent(ends)} width={width} ghost={ghost} foot={ends[1]} />
  );
  switch (part) {
    case "Cabeça":
      return <Blob d={ovalPath(head)} ghost={ghost} />;
    case "Tronco":
      return (
        <>
          <Blob d={ovalPath(rig.torso)} ghost={ghost} />
          {!ghost && (
            <ellipse
              className="fill-foreground/10 stroke-none"
              cx={rig.torso.x}
              cy={rig.torso.y + rig.torso.ry * 0.35}
              rx={rig.torso.rx * 0.6}
              ry={rig.torso.ry * 0.5}
            />
          )}
        </>
      );
    case "Tórax":
      return <Blob d={ovalPath(rig.chest)} ghost={ghost} />;
    case "Abdômen": {
      const { x, y, rx, ry } = rig.belly;
      return (
        <>
          <Blob d={ovalPath(rig.belly)} ghost={ghost} />
          {!ghost && (
            <path
              className="fill-none stroke-background/80 stroke-[3]"
              d={[-0.35, 0.15, 0.6]
                .map(
                  (h) =>
                    `M${x - rx * 0.7} ${y + ry * h} Q${x} ${y + ry * (h + 0.25)} ${x + rx * 0.7} ${y + ry * h}`,
                )
                .join(" ")}
            />
          )}
        </>
      );
    }
    case "Braço esquerdo":
      return limb(rig.leftArm, 11);
    case "Braço direito":
      return limb(rig.rightArm, 11);
    case "Perna esquerda":
      return limb(rig.leftLeg, 14);
    case "Perna direita":
      return limb(rig.rightLeg, 14);
    case "Patas dianteiras":
    case "Patas traseiras": {
      const pair = part === "Patas dianteiras" ? rig.front : rig.hind;
      return pair.map((ends, index) => <g key={index}>{limb(ends, 10)}</g>);
    }
    case "Cauda": {
      const [x, y] = rig.tail;
      return (
        <Limb
          d={`M${x} ${y} C${x + 36} ${y + 12} ${x + 44} ${y - 22} ${x + 28} ${y - 40}`}
          width={11}
          ghost={ghost}
          foot={[x + 28, y - 40]}
        />
      );
    }
    case "Asas": {
      const [x, y] = rig.wing;
      return [-1, 1].map((s) => (
        <g key={s} className="fill-primary/30">
          <Blob
            ghost={ghost}
            d={`M${x} ${y} Q${x + s * 50} ${y - 72} ${x + s * 104} ${y - 48} Q${x + s * 92} ${y - 24} ${x + s * 98} ${y - 6} Q${x + s * 72} ${y - 16} ${x + s * 66} ${y + 14} Q${x + s * 40} ${y - 4} ${x} ${y + 14} Z`}
          />
        </g>
      ));
    }
    case "Tentáculos": {
      const [x, y] = rig.tentacle;
      return [-1, 1].flatMap((s) =>
        [0, 1].map((i) => (
          <Limb
            key={`${s}${i}`}
            d={`M${x + s * 14} ${y + i * 14} C${x + s * 70} ${y - 16 + i * 30} ${x + s * 46} ${y + 44 + i * 8} ${x + s * (90 - i * 16)} ${y + 24 + i * 22}`}
            width={8}
            ghost={ghost}
          />
        )),
      );
    }
    case "Raízes": {
      const [x, y] = rig.root;
      const floor = Math.min(y + 28, 182);
      return [-48, -22, 4, 28, 50].map((spread) => (
        <Limb
          key={spread}
          d={`M${x + spread * 0.3} ${y} Q${x + spread * 0.5} ${floor} ${x + spread} ${floor - Math.abs(spread) / 8}`}
          width={5}
          ghost={ghost}
        />
      ));
    }
    case "Antenas":
      return [-1, 1].map((s) => {
        const x = head.x + s * head.rx * 0.4;
        const y = head.y - head.ry * 0.8;
        const tip: Point = [x + s * 26, Math.max(y - 22, 7)];
        return (
          <g key={s}>
            <Limb
              d={`M${x} ${y} Q${x + s * 4} ${tip[1]} ${tip[0]} ${tip[1]}`}
              width={3}
              ghost={ghost}
            />
            {!ghost && <circle cx={tip[0]} cy={tip[1]} r="5" />}
          </g>
        );
      });
    case "Mandíbulas":
      return [-1, 1].map((s) => {
        const x = head.x + s * head.rx * 0.55;
        const y = head.y + head.ry * 0.6;
        return (
          <Blob
            key={s}
            ghost={ghost}
            d={`M${x} ${y} Q${x + s * 16} ${y + 14} ${x - s * 8} ${y + 24} Q${x + s * 2} ${y + 13} ${x - s * 8} ${y + 5} Z`}
          />
        );
      });
    case "Chapéu": {
      const { x, y, w, h } = cap;
      return (
        <>
          <Blob
            ghost={ghost}
            d={`M${x - w} ${y} C${x - w} ${y - h * 1.25} ${x + w} ${y - h * 1.25} ${x + w} ${y} Q${x} ${y + h * 0.22} ${x - w} ${y} Z`}
          />
          {!ghost &&
            [
              [-0.5, 0.35, 0.13],
              [0.05, 0.68, 0.11],
              [0.52, 0.34, 0.15],
            ].map(([dx = 0, dy = 0, size = 0]) => (
              <ellipse
                key={dx}
                className="fill-background/60 stroke-none"
                cx={x + w * dx}
                cy={y - h * dy}
                rx={w * size}
                ry={h * size * 0.7}
              />
            ))}
        </>
      );
    }
  }
}

/** Do fundo para a frente. */
const BEHIND: Part[] = ["Asas", "Cauda", "Raízes", "Tentáculos", "Patas traseiras"];
const LIMBS: Part[] = ["Perna esquerda", "Perna direita", "Patas dianteiras"];
const BODY: Part[] = ["Tronco", "Abdômen", "Tórax"];
const FRONT: Part[] = [
  "Braço esquerdo",
  "Braço direito",
  "Cabeça",
  "Chapéu",
  "Mandíbulas",
  "Antenas",
];

const WHALE_TARGETS: Record<string, BodyTarget> = {
  Cabeça: "head",
  Tronco: "torso",
  "Patas dianteiras": "left_arm",
  "Patas traseiras": "left_leg",
  Cauda: "right_leg",
};

/** O desenho da criatura, montado com as partes escolhidas na anatomia. */
export function CreatureArt({
  bodyType,
  bodyParts,
  className,
}: {
  bodyType: string;
  bodyParts: string[];
  className?: string;
}) {
  const type = monsterBodyType(bodyType);
  const base = RIGS[type];
  const chosen = new Set(bodyParts);
  // Sem cabeça, o chapéu assenta no corpo (no fungo ele já nasce no talo).
  const rig =
    chosen.has("Cabeça") || type === "fungus"
      ? base
      : {
          ...base,
          cap:
            type === "whale"
              ? { x: 108, y: 60, w: 42, h: 30 }
              : {
                  x: base.torso.x,
                  y: base.torso.y - base.torso.ry * 0.6,
                  w: Math.max(base.torso.rx * 1.1, 40),
                  h: base.torso.ry * 0.8,
                },
        };
  // Sem nenhuma parte de tronco, um miolo discreto liga as outras.
  const core =
    type !== "whale" &&
    bodyParts.length > 0 &&
    !["Tronco", "Tórax", "Abdômen"].some((part) => chosen.has(part));
  const preset = new Set<string>(type === "custom" ? [] : MONSTER_BODY_PRESETS[type].parts);
  const unknown = bodyParts.filter(
    (part) => !(MONSTER_BODY_PART_OPTIONS as readonly string[]).includes(part),
  );
  const draw = (parts: Part[]) =>
    parts.map((part) => {
      // Na baleia, as partes do próprio modelo já vêm no desenho dela.
      if (type === "whale" && preset.has(part)) return null;
      if (!chosen.has(part) && !preset.has(part)) return null;
      // Contorno de mandíbula sem cabeça só riscaria o chapéu.
      if (part === "Mandíbulas" && !chosen.has(part) && !chosen.has("Cabeça")) return null;
      return <g key={part}>{drawPart(part, rig, !chosen.has(part))}</g>;
    });

  // Sem cabeça, o rosto vai para o que sobrar do corpo, abaixo da aba do chapéu.
  const spot = chosen.has("Cabeça")
    ? rig.head
    : chosen.has("Tronco") || core
      ? rig.torso
      : chosen.has("Tórax")
        ? rig.chest
        : chosen.has("Abdômen")
          ? rig.belly
          : null;
  const radius = spot ? Math.min(spot.rx, spot.ry) : 0;
  const brim = chosen.has("Chapéu") ? rig.cap.y + rig.cap.h * 0.11 + radius * 0.4 : 0;
  const faceOn = spot && { x: spot.x, y: Math.max(spot.y, brim) };

  return (
    <figure className={cn("space-y-2", className)}>
      {type === "whale" ? (
        <WhaleBody
          hidden={Object.entries(WHALE_TARGETS)
            .filter(([part]) => !chosen.has(part))
            .map(([, target]) => target)}
          behind={draw([...BEHIND, ...LIMBS])}
          front={draw([...BODY, ...FRONT])}
        />
      ) : (
        <svg
          viewBox="0 0 236 188"
          className="w-full fill-primary/70 stroke-foreground/60 stroke-[1.5]"
          role="img"
          aria-label={`Desenho da criatura: ${monsterBodyLabel(type)}`}
        >
          {draw(BEHIND)}
          {draw(LIMBS)}
          {draw(BODY)}
          {core && (
            <g className="fill-primary/40">
              <Blob d={ovalPath(rig.torso)} ghost={false} />
            </g>
          )}
          {draw(FRONT)}
          {faceOn && <Face x={faceOn.x} y={faceOn.y} r={radius} />}
        </svg>
      )}
      {unknown.length > 0 && (
        <figcaption className="flex flex-wrap justify-center gap-2">
          {unknown.map((part) => (
            <span
              key={part}
              className="rounded-full border border-primary bg-primary/10 px-2 py-0.5 text-xs"
            >
              + {part}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
