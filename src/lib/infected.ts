import { serializeMonsterAttacks, type CustomAttack } from "@/lib/custom-attacks";

type Blow = Pick<CustomAttack, "id" | "name" | "description" | "diceCount" | "damageFormula"> &
  Partial<CustomAttack>;

const blows = (list: Blow[]) =>
  serializeMonsterAttacks(
    list.map((blow) => ({
      ownerId: "",
      ownerType: "monster",
      skillKey: "attack_bonus",
      turnsCost: 1,
      status: "approved",
      createdAt: new Date().toISOString(),
      energyCost: 0,
      range: 1,
      reach: "corpo-a-corpo",
      resistanceType: "Defesa",
      damageType: "Físico",
      durationRounds: 2,
      handSlot: "none",
      effectCondition: "none",
      ...blow,
    })),
  );

const bite = (diceCount: number, damageFormula: string): Blow => ({
  id: "infectado-mordida",
  name: "Mordida",
  description: "Dentes escuros, sem hesitação.",
  diceCount,
  damageFormula,
  effectCondition: "infected",
});

/** Quem o fungo toma levanta com esta ficha, igual para qualquer personagem. */
export function infectedMonster(name: string, avatarUrl: string) {
  return {
    name: `${name}, infectado`,
    avatar_url: avatarUrl,
    description: "O fungo despertou na morte. O corpo anda; quem morava nele, não.",
    former_life: name,
    hp_max: 16,
    defense: 8,
    attack_bonus: 2,
    initiative_bonus: 1,
    intelecto: 2,
    psique: 3,
    fisico: 4,
    motor: 3,
    attacks: blows([bite(2, "1d6+1")]),
  };
}

/** Os três estágios que a ADB conhece, do mais fraco ao que ninguém registrou. */
export const READY_INFECTED = [
  {
    about: "Perigo baixo. Ainda parece gente.",
    row: {
      name: "Infectado inicial",
      description:
        "Pálido, com olheiras e manchas escuras. Ouve um zumbido, tem sede o tempo todo e a raiva vem sem aviso.",
      hp_max: 10,
      defense: 8,
      attack_bonus: 1,
      initiative_bonus: 0,
      intelecto: 3,
      psique: 2,
      fisico: 2,
      motor: 4,
      nature: "fungal",
      traits: ["Ainda responde pelo nome"],
      attacks: blows([
        {
          id: "inicial-empurrao",
          name: "Empurrão furioso",
          description: "Força demais para um corpo tão cansado.",
          diceCount: 1,
          damageFormula: "1d4",
        },
        bite(1, "1d4"),
      ]),
    },
  },
  {
    about: "Perigo médio. Em transe, segue o barulho.",
    row: {
      name: "Infectado em transe",
      description:
        "Cabeça raspada, pele cadavérica e uma ferida necrosada no crânio. Fica parado até ouvir alguma coisa.",
      hp_max: 16,
      defense: 8,
      attack_bonus: 3,
      initiative_bonus: 1,
      intelecto: 2,
      psique: 4,
      fisico: 4,
      motor: 4,
      nature: "fungal",
      traits: ["Reage a barulho"],
      attacks: blows([
        bite(2, "1d6+1"),
        {
          id: "transe-garras",
          name: "Unhas quebradas",
          description: "Rasga a pele antes de alcançar o rosto.",
          diceCount: 1,
          damageFormula: "1d6",
          effectCondition: "bleeding",
        },
      ]),
    },
  },
  {
    about: "Perigo alto. Se esconde e ataca por trás.",
    row: {
      name: "Sem registro",
      description:
        "A ADB não tem ficha para isto. O que sobrou de gente serve só de estrutura para o resto.",
      hp_max: 26,
      defense: 10,
      attack_bonus: 4,
      initiative_bonus: 4,
      intelecto: 2,
      psique: 5,
      fisico: 5,
      motor: 6,
      nature: "fungal",
      traits: ["casca", "Se esconde e ataca por trás"],
      attacks: blows([
        {
          id: "registro-bote",
          name: "Bote pelas costas",
          description: "O teto estava vazio um segundo atrás.",
          diceCount: 2,
          damageFormula: "1d8+2",
          effectCondition: "bleeding",
        },
        bite(2, "1d6+2"),
        {
          id: "registro-coro",
          name: "Coro",
          description: "Muitas vozes, uma garganta. Todas dizem o mesmo nome.",
          diceCount: 1,
          damageFormula: "1d6",
          range: 5,
          reach: "distancia",
          resistanceType: "Vontade",
          damageType: "Mental",
          effectCondition: "fear",
        },
      ]),
    },
  },
] as const;
