import { ALL_SKILLS } from "@/lib/skills";

/**
 * Nicles Base é o fungo comum, público, que quase todo mundo carrega. Infecção é o Nicles 14:
 * contaminação inicial, parcial e total, curáveis; na seguinte o corpo vira monstro.
 */
type Host = { fungus?: string | null; infection?: number | null };

/** Antes da migração 0038 as colunas não vêm na linha: tudo sobre infecção fica escondido. */
export const hasInfection = (c: object) => "infection" in c;

export const isFungusFree = (c: Host) => c.fungus === "none";

/** Item fúngico não faz nada num corpo sem fungo. */
export const itemReacts = (item: { fungal?: boolean | null }, c: Host) =>
  !item.fungal || !isFungusFree(c);

/** Até a contaminação total o antifúngico ainda cura; depois dela não sobra ninguém para curar. */
export const INFECTION_MAX = 3;
export const MONSTER_STAGE = 4;

export const INFECTION_STAGES = [
  {
    name: "contaminação inicial",
    text: "Exaustão, olheiras e um zumbido que não passa.",
    skills: { vigor: -1 },
  },
  {
    name: "contaminação parcial",
    text: "Pele cadavérica, hematomas, transe. Cada barulho chama.",
    skills: { vigor: -1, compostura: -1, percepcao: 1 },
  },
  {
    name: "contaminação total",
    text: "O corpo já não obedece a uma mente só.",
    skills: { vigor: -2, compostura: -2, percepcao: 1, instinto: 1 },
  },
  {
    name: "monstro",
    text: "O corpo anda. Quem morava nele, não.",
    skills: { vigor: -2, compostura: -2, percepcao: 1, instinto: 1 },
  },
] as const satisfies readonly { name: string; text: string; skills: Record<string, number> }[];

export const infectionOf = (c: Host) =>
  Math.min(MONSTER_STAGE, Math.max(0, Math.floor(c.infection ?? 0)));

/** Estágio atual, com nome e sintomas; null para quem está limpo. */
export const infectionStage = (c: Host) => INFECTION_STAGES[infectionOf(c) - 1] ?? null;

export const infectionBonus = (c: Host, skillKey: string): number =>
  (infectionStage(c)?.skills as Record<string, number> | undefined)?.[skillKey] ?? 0;

/** "−1 Vigor, +1 Percepção" */
export function infectionEffect(c: Host): string {
  return Object.entries(infectionStage(c)?.skills ?? {})
    .map(
      ([key, v]) =>
        `${v > 0 ? "+" : "−"}${Math.abs(v)} ${ALL_SKILLS.find((s) => s.key === key)?.name ?? key}`,
    )
    .join(", ");
}

/** Quem recusou o fungo tem o corpo mais inteiro: +20% de PV. */
export const fungusFreeHp = (hp: number, c: Host) => (isFungusFree(c) ? Math.round(hp * 1.2) : hp);

// ---------- Itens ----------

type Item = {
  survival_tag?: string | null;
  tainted?: boolean | null;
  analysis?: number | null;
  document_id?: string | null;
  mod_key?: string | null;
  fungal?: boolean | null;
};

export const ANTIFUNGAL = "Antifúngico";
export const NICLES_BASE = "Nicles Base";

export const fungalEffectOf = (item: Item): typeof ANTIFUNGAL | typeof NICLES_BASE | null =>
  item.survival_tag === ANTIFUNGAL || item.survival_tag === NICLES_BASE ? item.survival_tag : null;

export const ANALYZE_DIFFICULTY = 10;
/** Quem não tem fungo sente o cheiro dele de longe. */
export const FUNGUS_FREE_ANALYZE = 2;
export const ANALYZE_SKILLS = ["enciclopedia", "tecnica", "percepcao"] as const;

/** Remédio ou cápsula que não mudaria nada em quem usa; vazio = pode gastar. */
export function fungalWasteText(
  item: Item & {
    name: string;
    heal_hp?: number | null;
    restore_energy?: number | null;
    temp_shield?: number | null;
  },
  c: Host,
  conditions: string[] = [],
): string {
  if (!itemReacts(item, c)) return `Corpo sem fungo: ${item.name} não reage e continua na mochila.`;
  if (item.heal_hp || item.restore_energy || item.temp_shield) return "";
  const effect = fungalEffectOf(item);
  if (effect === ANTIFUNGAL && infectionOf(c) === 0 && !conditions.includes("Infectado"))
    return `Nenhuma infecção para curar. ${item.name} continua na mochila.`;
  if (effect === NICLES_BASE && !isFungusFree(c))
    return `O fungo comum já vive ali. ${item.name} continua na mochila.`;
  return "";
}

/** Vale para qualquer item comum: oferecer só no contaminado entregaria a resposta. */
export const canAnalyze = (item: Item) =>
  "analysis" in item &&
  item.analysis === 0 &&
  !item.document_id &&
  !item.mod_key &&
  !fungalEffectOf(item);

/** O que se sabe do item; vazio enquanto ninguém descobriu nada. */
export const analysisText = (item: Item) =>
  item.analysis === 2
    ? item.tainted
      ? "Contaminado"
      : "Livre de contaminação"
    : item.analysis === 1
      ? "Análise inconclusiva"
      : "";

/** A unidade entregue veio contaminada? */
export const rollTaint = (chance: number | null | undefined, random = Math.random) =>
  random() * 100 < (chance ?? 0);
