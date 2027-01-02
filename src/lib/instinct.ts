// Instinto: voz interior que o mestre manda para um jogador só, ligada a uma perícia da ficha.
// Viaja em `sanity_whispers`, como os outros sussurros.

import { ALL_SKILLS, type AttributeKey } from "@/lib/skills";

const PREFIX = "Instinto: ";

export const instinctName = (skillName: string) => PREFIX + skillName;
export const isInstinct = (skillName: string | null | undefined) => !!skillName?.startsWith(PREFIX);
/** Nome da perícia, sem a marca do instinto. */
export const instinctSkillName = (skillName: string | null | undefined) =>
  isInstinct(skillName) ? skillName!.slice(PREFIX.length) : (skillName ?? "");

/** Perícia mais alta da ficha; no empate, a primeira da lista. */
export const bestSkill = (valueOf: (skillKey: string) => number) =>
  ALL_SKILLS.reduce((best, skill) => (valueOf(skill.key) > valueOf(best.key) ? skill : best)).key;

export const INSTINCT_LINES: Record<AttributeKey, string[]> = {
  intelecto: [
    "Essa história tem um furo. Os horários não batem.",
    "Isso já apareceu antes. Não é coincidência.",
    "Há um padrão aqui. Alguém arrumou esta cena.",
  ],
  psique: [
    "Essa pessoa está mentindo. Ou tem medo de dizer a verdade.",
    "Alguém está observando.",
    "Não confiar nesse sorriso.",
  ],
  fisico: [
    "O corpo já sentiu: o perigo está perto.",
    "Esse cheiro não é normal. Melhor não respirar fundo.",
    "Não recuar agora. Eles sentem fraqueza.",
  ],
  motor: [
    "Há uma saída. Pequena, mas há.",
    "A mão quer ir para a arma. Ainda não.",
    "Aquele passo no escuro veio de trás.",
  ],
};
