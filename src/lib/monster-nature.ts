import {
  MONSTER_DEFAULT_MENTAL,
  monsterMental,
  monsterMoveRange,
  type AttackOption,
} from "@/lib/combat";
import { parseMonsterAttacks } from "@/lib/custom-attacks";
import type { Monster } from "@/lib/rpg-queries";

export const NATURES = [
  { key: "human", name: "Humano", text: "Gente. Pensa, negocia e guarda rancor." },
  { key: "animal", name: "Animal", text: "Instinto, território e fome." },
  {
    key: "fungal",
    name: "Fúngico",
    text: "O fungo comanda. Infectado que cai diante dele levanta como inimigo.",
  },
] as const;
export type Nature = (typeof NATURES)[number]["key"];

type Trait = {
  key: string;
  nature: Nature;
  name: string;
  text: string;
  attack?: number;
  defense?: number;
  armor?: number;
  torsoArmor?: number;
  move?: number;
  mental?: number;
  /** Golpe corpo a corpo sem efeito próprio passa a deixar este. */
  effect?: "bleeding";
  infects?: boolean;
};

export const MONSTER_TRAITS: readonly Trait[] = [
  { key: "treinado", nature: "human", name: "Treinado", text: "+1 no ataque", attack: 1 },
  { key: "agil", nature: "human", name: "Ágil", text: "+1 na defesa", defense: 1 },
  { key: "colete", nature: "human", name: "Colete", text: "+2 RD no tronco", torsoArmor: 2 },
  { key: "sangue_frio", nature: "human", name: "Sangue-frio", text: "+2 no mental", mental: 2 },
  { key: "bote", nature: "animal", name: "Bote", text: "+1 no ataque", attack: 1 },
  { key: "couro", nature: "animal", name: "Couro grosso", text: "+1 RD no corpo todo", armor: 1 },
  { key: "corrida", nature: "animal", name: "Corrida", text: "+2 casas de movimento", move: 2 },
  {
    key: "presas",
    nature: "animal",
    name: "Presas",
    text: "Golpe corpo a corpo deixa Sangrando",
    effect: "bleeding",
  },
  { key: "fome", nature: "fungal", name: "Fome", text: "+1 no ataque", attack: 1 },
  { key: "casca", nature: "fungal", name: "Casca", text: "+1 RD no corpo todo", armor: 1 },
  { key: "rede", nature: "fungal", name: "Rede viva", text: "+2 no mental", mental: 2 },
  {
    key: "esporos",
    nature: "fungal",
    name: "Esporos",
    text: "Golpe corpo a corpo deixa Infectado",
    infects: true,
  },
];

/** Traços escritos pelo mestre: só texto, sem número. */
export const CUSTOM_TRAIT_LENGTH = 60;

type Host = { nature?: string | null; traits?: string[] | null };

/** Antes da migração 0039 a coluna não vem na linha: tipo e traços ficam escondidos. */
export const hasNature = (m: object) => "nature" in m;

export const natureOf = (m: Host): Nature =>
  NATURES.find((n) => n.key === m.nature)?.key ?? "human";
export const natureName = (m: Host) => NATURES.find((n) => n.key === natureOf(m))!.name;

/** Traço pronto de outro tipo não vale: a troca de tipo não deixa sobra. */
export const traitsOf = (m: Host) =>
  MONSTER_TRAITS.filter((t) => t.nature === natureOf(m) && m.traits?.includes(t.key));
export const customTraitsOf = (m: Host) =>
  (m.traits ?? []).filter((name) => !MONSTER_TRAITS.some((t) => t.key === name));

/** Ficha com os traços já somados: é ela que entra em cena. */
export function withTraits<T extends Monster>(m: T): T {
  const traits = traitsOf(m);
  if (traits.length === 0) return m;
  const sum = (key: "attack" | "defense" | "armor" | "torsoArmor" | "move" | "mental") =>
    traits.reduce((total, t) => total + (t[key] ?? 0), 0);
  const armor = sum("armor");
  return {
    ...m,
    attack_bonus: m.attack_bonus + sum("attack"),
    defense: m.defense + sum("defense"),
    armor_head: m.armor_head + armor,
    armor_torso: m.armor_torso + armor + sum("torsoArmor"),
    armor_arms: m.armor_arms + armor,
    armor_legs: m.armor_legs + armor,
    // Motor 1 e mental 1/1 significam "não definido": a soma parte do valor padrão.
    ...(sum("move") ? { motor: monsterMoveRange(m.motor) + sum("move") } : {}),
    ...(sum("mental")
      ? { psique: (monsterMental(m) || MONSTER_DEFAULT_MENTAL) + sum("mental") }
      : {}),
  };
}

/** O que os traços fazem com quem é atingido. */
export function traitAttack(option: AttackOption, m: Host | undefined): AttackOption {
  const traits = m ? traitsOf(m) : [];
  if (traits.length === 0 || option.range > 2 || option.resistanceType === "Vontade") return option;
  const effect = traits.find((t) => t.effect)?.effect;
  const free = !option.effectCondition || option.effectCondition === "none";
  return {
    ...option,
    ...(effect && free ? { effectCondition: effect, durationRounds: 2 } : {}),
    ...(traits.some((t) => t.infects) ? { infects: true } : {}),
  };
}

/** Inimigo que carrega o fungo: pelo tipo ou, antes da 0039, por uma mordida que infecta. */
export const isFungal = (m: (Host & Pick<Monster, "id" | "attacks">) | undefined) =>
  !!m &&
  (m.nature === "fungal" ||
    parseMonsterAttacks(m.id, m.attacks).some((a) => a.effectCondition === "infected"));
