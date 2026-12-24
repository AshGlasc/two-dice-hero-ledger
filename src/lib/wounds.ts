import type { BodyTarget } from "@/lib/combat";
import { BODY_PARTS, type BodyPartKey } from "@/lib/skills";

/** Estado de cada parte: 0 normal (ou ausente), 1 ferido, 2 grave. */
export type Wounds = Partial<Record<BodyPartKey, number>>;

/** Rodadas que duram Caído, Atordoado e Sangrando vindos de um ferimento grave. */
export const WOUND_ROUNDS = 2;

const PART_OF: Record<BodyTarget, BodyPartKey> = {
  general: "tronco",
  torso: "tronco",
  head: "cabeca",
  left_arm: "braco_esq",
  right_arm: "braco_dir",
  left_leg: "perna_esq",
  right_leg: "perna_dir",
};
export const partOfTarget = (target: BodyTarget) => PART_OF[target];

export function parseWounds(raw: unknown): Wounds {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Wounds = {};
  for (const { key } of BODY_PARTS) {
    const level = (raw as Record<string, unknown>)[key];
    if (level === 1 || level === 2) out[key] = level;
  }
  return out;
}

export function characterWounds(
  body: { character_id: string; part_key: string; state: number }[] | undefined,
  characterId: string,
): Wounds {
  return parseWounds(
    Object.fromEntries(
      (body ?? []).filter((b) => b.character_id === characterId).map((b) => [b.part_key, b.state]),
    ),
  );
}

/** Dano de um só golpe que fere: um quarto do PV máximo, nunca menos de 3 nem mais de 8. */
export const woundThreshold = (hpMax: number) => Math.min(8, Math.max(3, Math.ceil(hpMax / 4)));

/**
 * Nível da parte depois do golpe. Arranhão não muda nada; golpe forte piora um nível; o dobro
 * disso deixa grave de uma vez. null = o golpe não feriu.
 */
export function woundAfterHit(level: number, damage: number, hpMax: number): 1 | 2 | null {
  const threshold = woundThreshold(hpMax);
  if (damage < threshold) return null;
  return level >= 1 || damage >= threshold * 2 ? 2 : 1;
}

/** Condição que um ferimento grave causa na hora. Braço não causa: derruba a arma. */
export function severeCondition(part: BodyPartKey): "Sangrando" | "Caído" | "Atordoado" | null {
  if (part === "tronco") return "Sangrando";
  if (part === "cabeca") return "Atordoado";
  return part.startsWith("perna") ? "Caído" : null;
}

/**
 * Quanto os ferimentos tiram. Dois braços (ou pernas) feridos não somam: vale o pior.
 * Inimigo não tem arma para soltar no mapa, então braço grave tira 2 do ataque dele.
 */
export function woundPenalties(wounds: Wounds, isMonster = false) {
  const arm = Math.max(wounds.braco_dir ?? 0, wounds.braco_esq ?? 0);
  const leg = Math.max(wounds.perna_dir ?? 0, wounds.perna_esq ?? 0);
  return {
    attack: arm === 0 ? 0 : arm === 2 && isMonster ? 2 : 1,
    defense: (wounds.tronco ?? 0) > 0 ? 1 : 0,
    mental: (wounds.cabeca ?? 0) > 0 ? 1 : 0,
    move: leg > 0 ? 1 : 0,
  };
}

/** Nome do estado de uma parte; serve para qualquer nome de parte, sem concordância. */
export const woundName = (level: number) =>
  level === 2 ? "ferimento grave" : level === 1 ? "ferimento leve" : "sem ferimento";

/** Resumo curto do que os ferimentos fazem; vazio se não há nenhum. */
export function woundSummary(wounds: Wounds, isMonster = false): string {
  const p = woundPenalties(wounds, isMonster);
  return [
    p.attack ? `−${p.attack} no ataque` : "",
    p.defense ? `−${p.defense} na defesa` : "",
    p.move ? "anda 1 casa a menos" : "",
    p.mental ? (isMonster ? "−1 para resistir" : "−1 em Intelecto e Psique") : "",
  ]
    .filter(Boolean)
    .join(", ");
}

/** O que acontece ao ferir cada parte, para quem está escolhendo onde mirar. */
export function partEffects(
  part: BodyPartKey,
  isMonster = false,
): { hurt: string; severe: string } {
  if (part === "tronco") return { hurt: "−1 na defesa", severe: "sangra" };
  if (part === "cabeca")
    return {
      hurt: isMonster ? "−1 para resistir a Intimidar e Convencer" : "−1 em Intelecto e Psique",
      severe: "fica atordoado",
    };
  if (part.startsWith("perna")) return { hurt: "anda 1 casa a menos", severe: "cai" };
  return { hurt: "−1 no ataque", severe: isMonster ? "−2 no ataque" : "solta a arma" };
}

/** Parte que um curativo trata: a pior; no empate, a primeira da lista do corpo. */
export function worstWound(wounds: Wounds): BodyPartKey | null {
  let worst: BodyPartKey | null = null;
  for (const { key } of BODY_PARTS)
    if ((wounds[key] ?? 0) > (worst ? (wounds[worst] ?? 0) : 0)) worst = key;
  return worst;
}
