import { serializeMonsterAttacks } from "@/lib/custom-attacks";

/** Quem morre pelo fungo levanta com esta ficha, igual para qualquer personagem. */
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
    attacks: serializeMonsterAttacks([
      {
        id: "infectado-mordida",
        ownerId: "",
        ownerType: "monster",
        name: "Mordida",
        skillKey: "attack_bonus",
        turnsCost: 1,
        diceCount: 2,
        description: "Dentes escuros, sem hesitação.",
        status: "approved",
        createdAt: new Date().toISOString(),
        energyCost: 0,
        range: 1,
        reach: "corpo-a-corpo",
        resistanceType: "Defesa",
        damageType: "Físico",
        durationRounds: 2,
        damageFormula: "1d6+1",
        handSlot: "none",
        effectCondition: "infected",
      },
    ]),
  };
}
