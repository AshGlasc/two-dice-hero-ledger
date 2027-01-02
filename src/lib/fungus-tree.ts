import { COMPANION_LEVEL } from "@/lib/companion";
import { isFungusFree } from "@/lib/infection";

export const GRAFT_LEVEL = 5;
export const DOMINATOR_LEVEL = 7;

/**
 * Árvore do fungo: pontos de nível trocados por melhorias no corpo.
 * Ficam em `characters.fungus_perks`; tudo o que elas mudam sai daqui.
 */
export const PERK_BRANCHES = [
  { key: "mente", name: "Mente" },
  { key: "corpo", name: "Corpo" },
  { key: "vinculo", name: "Vínculo" },
  { key: "cultivo", name: "Cultivo" },
] as const;

export type PerkKey =
  | "rede"
  | "memoria"
  | "casca"
  | "tendao"
  | "carne"
  | "elo"
  | "casca_companheiro"
  | "mantimentos"
  | "enxerto"
  | "dominio";

export type Perk = {
  key: PerkKey;
  branch: (typeof PERK_BRANCHES)[number]["key"];
  name: string;
  cost: number;
  text: string;
  flavor: string;
  needs?: PerkKey;
  level?: number;
};

export const PERKS: Perk[] = [
  {
    key: "rede",
    branch: "mente",
    name: "Rede de Esporos",
    cost: 2,
    text: "Mensagens telepáticas para qualquer aliado com fungo, a qualquer distância.",
    flavor: "A frase chega inteira, sem passar pela boca.",
  },
  {
    key: "memoria",
    branch: "mente",
    name: "Memória do Micélio",
    cost: 1,
    text: "+1 em Enciclopédia e Percepção.",
    flavor: "Lembranças de gente que nunca esteve ali.",
  },
  {
    key: "casca",
    branch: "corpo",
    name: "Casca Viva",
    cost: 1,
    text: "O primeiro golpe físico de cada combate não causa dano nem efeito.",
    flavor: "A pele endurece antes do medo.",
  },
  {
    key: "tendao",
    branch: "corpo",
    name: "Tendões de Micélio",
    cost: 1,
    text: "+1 casa de movimento por turno.",
    flavor: "As pernas decidem um instante antes.",
  },
  {
    key: "carne",
    branch: "corpo",
    name: "Carne que Fecha",
    cost: 1,
    needs: "casca",
    text: "Recuperar o fôlego em cena também devolve 2 PV.",
    flavor: "Os fios brancos costuram por dentro.",
  },
  {
    key: "elo",
    branch: "vinculo",
    name: "Elo Vivo",
    cost: 1,
    level: COMPANION_LEVEL,
    text: "O companheiro luta como se o personagem tivesse 2 níveis a mais.",
    flavor: "Dois corpos, um só susto.",
  },
  {
    key: "casca_companheiro",
    branch: "vinculo",
    name: "Casca Partilhada",
    cost: 1,
    needs: "elo",
    level: COMPANION_LEVEL,
    text: "O companheiro também aguenta o primeiro golpe físico de cada combate.",
    flavor: "O que cobre um, cobre o outro.",
  },
  {
    key: "mantimentos",
    branch: "cultivo",
    name: "Cultivar Mantimentos",
    cost: 1,
    text: "Na mochila, comida, água e remédio já analisados viram versão de micélio, mais forte. 1 de energia por unidade.",
    flavor: "Cresce no escuro, em silêncio, com fome.",
  },
  {
    key: "enxerto",
    branch: "cultivo",
    name: "Enxertar Armas",
    cost: 2,
    level: GRAFT_LEVEL,
    text: "Nas armas de fogo, cresce uma Mira Fúngica ou um Carregador de Sangue. 1 de sanidade por enxerto.",
    flavor: "O metal aceita. A mão demora um pouco mais.",
  },
  {
    key: "dominio",
    branch: "cultivo",
    name: "Esporo Dominador",
    cost: 3,
    level: DOMINATOR_LEVEL,
    text: "Em qualquer arma, cresce um esporo que domina um monstro por um turno e libera golpes próprios. 1 de sanidade por enxerto.",
    flavor: "Por um instante, dois corpos e uma vontade só.",
  },
];

/** O que fica fora da vista do jogador até o nível chegar. */
export const hiddenByLevel = (perk: string, level: number | null | undefined) =>
  (perk === "enxerto" && (level ?? 1) < GRAFT_LEVEL) ||
  (perk === "dominio" && (level ?? 1) < DOMINATOR_LEVEL);

type Host = { fungus?: string | null; fungus_perks?: string[] | null };

/** Antes da migração 0047 a coluna não vem na linha: a árvore fica escondida. */
export const hasTree = (c: object) => "fungus_perks" in c;

export const perkByKey = (key: string) => PERKS.find((p) => p.key === key);

/** A melhoria funciona agora? Num corpo sem fungo todas dormem. */
export const hasPerk = (c: Host | null | undefined, key: PerkKey) =>
  !!c && !isFungusFree(c) && !!c.fungus_perks?.includes(key);

const MEMORY_SKILLS = ["enciclopedia", "percepcao"];
export const perkBonus = (c: Host, skillKey: string) =>
  MEMORY_SKILLS.includes(skillKey) && hasPerk(c, "memoria") ? 1 : 0;

export const perkMove = (c: Host | null | undefined) => (hasPerk(c, "tendao") ? 1 : 0);

/** PV que voltam ao recuperar o fôlego em cena. */
export const BREATH_HEAL = 2;

const BOND_LEVELS = 2;
/** Nível que vale para a força do companheiro. */
export const companionLevel = (owner: Host & { level?: number | null }) =>
  (owner.level ?? 1) + (hasPerk(owner, "elo") ? BOND_LEVELS : 0);

/**
 * A casca ainda está inteira neste combate? `owner` é o dono, quando quem está em cena é
 * um companheiro. Sem a coluna `shell_used` não há onde gravar o uso, então não vale.
 */
export function shellReady(
  x: { shell_used?: boolean | null },
  character: Host | null | undefined,
  owner?: Host | null,
) {
  if (!("shell_used" in x) || x.shell_used) return false;
  return hasPerk(character, "casca") || hasPerk(owner, "casca_companheiro");
}

/** Por que a melhoria não pode ser despertada; null = pode. */
export function perkBlock(
  c: Host & { level?: number | null; skill_points?: number | null; died_at?: string | null },
  perk: Perk,
): string | null {
  const owned = c.fungus_perks ?? [];
  if (owned.includes(perk.key)) return "já desperta";
  if (isFungusFree(c)) return "corpo sem fungo";
  if (c.died_at) return "personagem morto";
  if (perk.level && (c.level ?? 1) < perk.level) return `a partir do nível ${perk.level}`;
  if (perk.needs && !owned.includes(perk.needs)) return `depois de ${perkByKey(perk.needs)!.name}`;
  const missing = perk.cost - (c.skill_points ?? 0);
  if (missing > 0) return missing === 1 ? "falta 1 ponto" : `faltam ${missing} pontos`;
  return null;
}

/** Melhoria desperta que depende desta: ela sai primeiro. */
export const perkDependent = (c: Host, key: PerkKey) =>
  PERKS.find((p) => p.needs === key && c.fungus_perks?.includes(p.key));
