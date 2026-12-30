import type { AttackOption } from "@/lib/combat";
import { isDominated } from "@/lib/dominate";
import type { Character, Monster } from "@/lib/rpg-queries";

/** Nível em que o personagem pode ter um companheiro. */
export const COMPANION_LEVEL = 5;

type Owner = Pick<Character, "id" | "level"> & { companion_id?: string | null };

/** Antes da migração 0033 a coluna não vem na linha: tudo sobre companheiros fica escondido. */
export const hasCompanions = (owner: object) => "companion_id" in owner;
export const canHaveCompanion = (owner: Owner) =>
  hasCompanions(owner) && (owner.level ?? 1) >= COMPANION_LEVEL;

export function companionOf(owner: Owner | null | undefined, monsters: Monster[]) {
  if (!owner || !canHaveCompanion(owner) || !owner.companion_id) return null;
  return monsters.find((m) => m.id === owner.companion_id) ?? null;
}

/** Dono do companheiro em cena. Aliado emprestado pelo mestre não conta: luta com a força toda. */
export function companionOwner<T extends Owner>(
  x: { monster_id: string | null; controller_id?: string | null; conditions?: string[] | null },
  characters: T[],
): T | null {
  // Dominado da mesma espécie do companheiro continua sendo só um monstro dominado.
  if (!x.monster_id || !x.controller_id || isDominated(x)) return null;
  const owner = characters.find((c) => c.id === x.controller_id);
  return owner && owner.companion_id === x.monster_id ? owner : null;
}

/** Ao lado do jogador a criatura luta contida: ajuda sem ofuscar ninguém e cresce com o dono. */
export function companionStats(
  monster: Pick<Monster, "hp_max" | "defense" | "attack_bonus">,
  level: number,
) {
  return {
    hp: Math.min(monster.hp_max, 5 + 2 * level),
    defense: Math.min(monster.defense, 10),
    attack: Math.min(monster.attack_bonus, level),
  };
}

export const COMPANION_ARMOR_MAX = 1;

/** No máximo um dado de dano e +2; o acerto não passa do nível do dono. */
export function companionAttack(option: AttackOption, level: number): AttackOption {
  const { damage } = option;
  return {
    ...option,
    hitBonus: Math.min(option.hitBonus, level),
    damage: {
      count: Math.min(damage.count, 1),
      sides: damage.sides,
      bonus: Math.min(damage.bonus, damage.count === 0 ? 4 : 2),
    },
  };
}

/** Casa livre mais perto do dono, até 3 casas; null se estiver tudo ocupado. */
export function cellBeside(
  from: { x: number; y: number },
  isFree: (x: number, y: number) => boolean,
) {
  for (let ring = 1; ring <= 3; ring++)
    for (let dy = -ring; dy <= ring; dy++)
      for (let dx = -ring; dx <= ring; dx++)
        if (Math.max(Math.abs(dx), Math.abs(dy)) === ring && isFree(from.x + dx, from.y + dy))
          return { x: from.x + dx, y: from.y + dy };
  return null;
}
