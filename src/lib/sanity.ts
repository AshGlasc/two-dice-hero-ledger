import { sequelasOf } from "@/lib/downed";
import { isFungusFree } from "@/lib/infection";
import { ALL_SKILLS } from "@/lib/skills";

export const SANITY_MAX = 6;
/** Sem Fungo: +20%, arredondado. */
export const SANITY_MAX_FREE = 7;
/** Daqui para baixo a mente está no limite: −1 em Psique. */
export const SANITY_LOW = 2;
/** Quem ganha uma cicatriz volta a este valor. */
export const SANITY_AFTER_SCAR = 3;

type Mind = {
  sanity_current?: number | null;
  sanity_max?: number | null;
  scars?: string[] | null;
  fungus?: string | null;
};

export const sanityMaxOf = (c: Mind) => (isFungusFree(c) ? SANITY_MAX_FREE : SANITY_MAX);

/** Sanidade atual. Ficha de antes desta regra (máximo gravado diferente de 6 e 7) conta como cheia. */
export function sanityOf(c: Mind): number {
  const max = sanityMaxOf(c);
  if (c.sanity_max !== SANITY_MAX && c.sanity_max !== SANITY_MAX_FREE) return max;
  return Math.min(max, Math.max(0, c.sanity_current ?? max));
}

export const lowSanityPenalty = (c: Mind) => (sanityOf(c) <= SANITY_LOW ? 1 : 0);

/** Cicatrizes da mente: permanentes, com um lado bom e um ruim. */
export const SCARS = [
  {
    key: "paranoia",
    name: "Paranoia",
    text: "Tem sempre alguém parado na esquina.",
    up: "percepcao",
    down: "sugestao",
  },
  {
    key: "compulsao",
    name: "Compulsão",
    text: "Contar portas e janelas acalma. Por um tempo.",
    up: "calculo_visual",
    down: "compostura",
  },
  {
    key: "frieza",
    name: "Frieza",
    text: "Já viu demais para se comover.",
    up: "autoridade",
    down: "empatia",
  },
  {
    key: "insonia",
    name: "Insônia",
    text: "O corpo cansa, mas não desliga.",
    up: "instinto",
    down: "vigor",
  },
  {
    key: "vozes",
    name: "Vozes",
    text: "Elas às vezes têm razão.",
    up: "imperio_interior",
    down: "logica",
  },
  {
    key: "fatalismo",
    name: "Fatalismo",
    text: "Se vai doer, que doa logo.",
    up: "limiar_dor",
    down: "vontade",
  },
] as const;
export type Scar = (typeof SCARS)[number];

export const scarsOf = (c: Mind): Scar[] => SCARS.filter((s) => c.scars?.includes(s.key));

export const scarBonus = (c: Mind, skillKey: string) =>
  scarsOf(c).reduce((sum, s) => sum + (s.up === skillKey ? 1 : s.down === skillKey ? -1 : 0), 0) -
  sequelasOf(c).filter((s) => s.down === skillKey).length;

/** Chegou a zero e ainda não escolheu. Sem a migração 0031 não há onde guardar a escolha. */
export const needsScar = (c: Mind) => sanityOf(c) === 0 && Array.isArray(c.scars);

/** Três opções fixas para esta ficha (recarregar a página não sorteia de novo). */
export function scarChoices(c: Mind & { id: string }): Scar[] {
  const free = SCARS.filter((s) => !c.scars?.includes(s.key));
  if (free.length <= 3) return free;
  const start = [...c.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % free.length;
  return [0, 1, 2].map((i) => free[(start + i) % free.length]!);
}

/** Valor depois da mudança. Quem está em zero só sai de lá escolhendo a cicatriz. */
export const sanityAfter = (c: Mind, delta: number) =>
  needsScar(c) ? 0 : Math.min(sanityMaxOf(c), Math.max(0, sanityOf(c) + delta));

/** Duplo 1 num teste de Psique tira 1 de sanidade. */
export const isMindBreak = (result: { dice: readonly number[] }, skillKey: string | undefined) =>
  !!skillKey &&
  result.dice.length === 2 &&
  result.dice.every((d) => d === 1) &&
  ALL_SKILLS.find((s) => s.key === skillKey)?.attribute === "psique";
