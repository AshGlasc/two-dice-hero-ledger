import {
  clampHitDice,
  isCustomAttack,
  parseMonsterAttacks,
  parseWeaponToAttack,
  slowActionAccuracyBonus,
  type EffectCondition,
} from "@/lib/custom-attacks";
import { parseDamage } from "@/lib/damage";
import type { CombatGroupData, Weapon } from "@/lib/rpg-queries";
import { ALL_SKILLS, resolveRoll, rollD6, skillTotal, type RollResult } from "@/lib/skills";
import { levelDamageBonus } from "@/lib/passives";
import { isDead, parseDowned, runsOut, type Downed } from "@/lib/downed";
import { DOMINATED, isDominated, SHUT_MIND } from "@/lib/dominate";
import { eagleRange, talentLevel } from "@/lib/talents";
import { perkBonus } from "@/lib/fungus-tree";
import { fungusFreeHp, infectionBonus, isFungusFree, itemReacts } from "@/lib/infection";
import { lowSanityPenalty, scarBonus } from "@/lib/sanity";
import { survivalSkillPenalty } from "@/lib/survival";
import { characterWounds, woundPenalties } from "@/lib/wounds";
import { INFECTED_MENTAL, modByKey, modEffects, moddedWeapon } from "@/lib/weapon-mods";
import { weaponTraits, type WeaponTrait, weaponKind } from "@/lib/weapon-traits";

export { parseDamage };

export const CONDITIONS = [
  "Atordoado",
  "Sangrando",
  "Em chamas",
  "Amedrontado",
  "Hesitante",
  "Envenenado",
  "Caído",
  "Cego",
  "Agarrado",
  "Infectado",
  "Invisível",
  SHUT_MIND,
] as const;

/** Emoji que aparece no rosto do jogador/monstro para cada efeito. */
export const CONDITION_EMOJI: Record<string, string> = {
  Atordoado: "💫",
  Sangrando: "🩸",
  "Em chamas": "🔥",
  Amedrontado: "😱",
  Hesitante: "💬",
  "Hostilidade Quebrada": "🕊️",
  Envenenado: "🤢",
  Caído: "🛌",
  Cego: "🙈",
  Agarrado: "🪢",
  Infectado: "🍄",
  Invisível: "👻",
  [DOMINATED]: "🧠",
  [SHUT_MIND]: "🔒",
};

export const conditionEmoji = (c: string) => CONDITION_EMOJI[c] ?? "❔";

export const MOVEMENT_RANGE = 6;

export const BODY_TARGETS = [
  { key: "general", label: "Geral", defenseModifier: 0 },
  { key: "left_arm", label: "Braço esquerdo", defenseModifier: 1 },
  { key: "right_arm", label: "Braço direito", defenseModifier: 1 },
  { key: "left_leg", label: "Perna esquerda", defenseModifier: 1 },
  { key: "right_leg", label: "Perna direita", defenseModifier: 1 },
  { key: "torso", label: "Peito / tronco", defenseModifier: 0 },
  { key: "head", label: "Cabeça", defenseModifier: 2 },
] as const;
export type BodyTarget = (typeof BODY_TARGETS)[number]["key"];

export function bodyTargetDefenseModifier(target: BodyTarget) {
  return BODY_TARGETS.find((part) => part.key === target)?.defenseModifier ?? 0;
}

/** Ataque geral, sem mirar, pega no tronco. */
export function armorPartForTarget(target: BodyTarget) {
  if (target.endsWith("_arm")) return "arms";
  if (target.endsWith("_leg")) return "legs";
  if (target === "head") return "head";
  return "torso";
}

export function armorReductionForTarget(
  items: { equipped?: boolean; armor_part?: string | null; armor_reduction?: number | null }[],
  target: BodyTarget,
) {
  const armorPart = armorPartForTarget(target);
  return items.reduce(
    (total, item) =>
      item.equipped && item.armor_part === armorPart
        ? total + Math.max(0, item.armor_reduction ?? 0)
        : total,
    0,
  );
}

/** Distância em quadrados, contando diagonais como um quadrado. */
export function gridDistance(fromX: number, fromY: number, toX: number, toY: number) {
  return Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY));
}

/** Condições mentais e físicas prejudicam ataques e defesas durante o combate. */
export function conditionPenalty(conditions: string[]) {
  return (
    conditions.filter(
      (condition) =>
        condition === "Atordoado" ||
        condition === "Caído" ||
        condition === "Amedrontado" ||
        condition === "Hesitante",
    ).length * 2
  );
}

/** O que cada condição faz, em poucas palavras. */
export const CONDITION_TEXT: Record<string, string> = {
  Atordoado: "−2 em ataque e defesa",
  Sangrando: "1d6 de dano no começo do turno",
  "Em chamas": "1d6 de dano no começo do turno",
  Amedrontado: "−2 em ataque e defesa",
  Hesitante: "−2 em ataque e defesa até o fim do turno",
  "Hostilidade Quebrada": "não ataca até ser atingido",
  Envenenado: "−2 em ataque",
  Caído: "−2 em ataque e defesa, anda metade",
  Cego: "−2 em ataque e defesa, −4 em ataque à distância",
  Agarrado: "não sai do lugar",
  Infectado: "−2 na mente; morrer assim desperta o fungo",
  [DOMINATED]: "obedece a quem o dominou até o fim do próximo turno",
  [SHUT_MIND]: "não pode ser dominado",
  Invisível: "+2 em defesa e no próximo ataque, que revela a posição",
};

/** Tudo que as condições tiram do ataque (negativo = bônus). Ataque contra a mente não usa. */
export const attackConditionPenalty = (conditions: string[], ranged = false) =>
  conditionPenalty(conditions) +
  (conditions.includes("Envenenado") ? 2 : 0) +
  (conditions.includes("Cego") ? (ranged ? 4 : 2) : 0) -
  (conditions.includes("Invisível") ? 2 : 0);

/** Tudo que as condições tiram da defesa do corpo (negativo = bônus). */
export const defenseConditionPenalty = (conditions: string[]) =>
  conditionPenalty(conditions) +
  (conditions.includes("Cego") ? 2 : 0) -
  (conditions.includes("Invisível") ? 2 : 0);

/** Golpe que voa até o alvo. Lança e rabada de 2 casas ainda são corpo a corpo. */
export const isShot = (option: AttackOption, distance: number | null) =>
  (distance ?? 0) > 1 &&
  option.range > 1 &&
  (option.range > 2 ||
    !(
      option.reach === "corpo-a-corpo" ||
      option.reach === "adjacente" ||
      (option.traits && weaponKind(option.traits) === "corpo")
    ));

/** Agarrado não anda; Caído anda metade. */
export const conditionMove = (range: number, conditions: string[]) =>
  conditions.includes("Agarrado")
    ? 0
    : conditions.includes("Caído")
      ? Math.max(1, Math.floor(range / 2))
      : range;

/** O que os jogadores veem da vida de um inimigo: o estado, nunca o número. */
export function hpState(current: number, max: number) {
  const share = current / Math.max(1, max);
  if (current <= 0) return "Derrubado";
  if (share >= 1) return "Ileso";
  if (share > 0.6) return "Arranhado";
  if (share > 0.3) return "Ferido";
  return "Por um fio";
}

/** Infectado enfraquece a mente: resistir, e atacar contra a Vontade de alguém. */
export const infectedPenalty = (conditions: string[]) =>
  conditions.includes("Infectado") ? INFECTED_MENTAL : 0;

/** Skill usada para rolar iniciativa dos jogadores. */
export const INITIATIVE_SKILL = "velocidade_reacao";

export const MONSTER_LIMITS = {
  hp: { min: 1, max: 300 },
  defense: { min: 2, max: 20 },
  attack: { min: 0, max: 20 },
  initiative: { min: 0, max: 20 },
} as const;

type Orderable = {
  id: string;
  initiative: number | null;
  created_at: string;
  character_id?: string | null;
  controller_id?: string | null;
  conditions?: string[] | null;
};

/**
 * Maior iniciativa primeiro; sem iniciativa vai para o fim; empate = quem entrou antes.
 * Aliado empatado com quem o comanda age logo depois dele, na frente dos outros empatados.
 */
export function sortByInitiative<T extends Orderable>(list: T[]): T[] {
  const leaderOf = (x: T) =>
    // Dominado não muda de lugar na fila: agiria duas vezes na mesma rodada.
    x.controller_id && !isDominated(x)
      ? list.find((y) => y.character_id === x.controller_id && y.initiative === x.initiative)
      : undefined;
  const followers = new Map<string, T[]>();
  const leaders: T[] = [];
  for (const x of byInitiative(list)) {
    const leader = leaderOf(x);
    if (leader) followers.set(leader.id, [...(followers.get(leader.id) ?? []), x]);
    else leaders.push(x);
  }
  return leaders.flatMap((x) => [x, ...(followers.get(x.id) ?? [])]);
}

function byInitiative<T extends Orderable>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.initiative === null && b.initiative === null)
      return a.created_at.localeCompare(b.created_at);
    if (a.initiative === null) return 1;
    if (b.initiative === null) return -1;
    if (b.initiative !== a.initiative) return b.initiative - a.initiative;
    return a.created_at.localeCompare(b.created_at);
  });
}

type TurnSlot = { id: string; out: boolean };

/** Fora da fila: monstro em 0 PV ou personagem morto. Caído ainda tem a vez, para resistir. */
export const outOfTurn = (x: { kind: string; hp_current: number; downed?: unknown }) =>
  (x.kind === "monster" && x.hp_current <= 0) || isDead(x);

/**
 * Passa a vez para o próximo na ordem, pulando quem está fora de combate (monstro com 0 PV).
 * Ao voltar para o topo da fila, começa uma nova rodada.
 */
export function nextTurn(order: TurnSlot[], currentId: string | null, round: number) {
  if (order.length === 0) return { currentId: null, round };
  const alive = order.some((s) => !s.out);
  const start = order.findIndex((s) => s.id === currentId);
  if (start === -1) {
    const first = order.find((s) => !s.out) ?? order[0]!;
    return { currentId: first.id, round };
  }
  let idx = start;
  let nextRound = round;
  for (let i = 0; i < order.length; i++) {
    idx += 1;
    if (idx >= order.length) {
      idx = 0;
      nextRound += 1;
    }
    if (!alive || !order[idx]!.out) break;
  }
  return { currentId: order[idx]!.id, round: nextRound };
}

/** Rodadas restantes de cada condição, ignorando valores inválidos. */
export function parseDurations(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw).filter((entry): entry is [string, number] => typeof entry[1] === "number"),
  );
}

type TurnCombatant = Orderable & {
  kind: string;
  hp_current: number;
  conditions: string[];
  condition_durations: unknown;
  defending: boolean;
  downed?: unknown;
};

export type TurnPatch = {
  downed?: Downed;
  conditions?: string[];
  condition_durations?: Record<string, number>;
  defending?: boolean;
  controller_id?: null;
};

/**
 * Tudo o que muda ao passar a vez: quem é o próximo e um único ajuste por combatente.
 * Rodada nova desconta 1 das durações; "Hesitante" sai de quem acabou de agir; "Defender"
 * acaba quando a vez de quem se defendeu chega de novo. Caído que passou do prazo morre.
 */
export function planNextTurn(
  combatants: TurnCombatant[],
  currentId: string | null,
  round: number,
) {
  const slots = sortByInitiative(combatants).map((x) => ({ id: x.id, out: outOfTurn(x) }));
  let next = nextTurn(slots, currentId, round);
  const dying = new Map<string, Downed>();
  if (next.round !== round)
    for (const x of combatants) {
      const downed = parseDowned(x.downed);
      if (downed && runsOut(downed, next.round)) dying.set(x.id, { ...downed, dead: true });
    }
  if (dying.size > 0)
    next = nextTurn(
      slots.map((s) => (dying.has(s.id) ? { ...s, out: true } : s)),
      currentId,
      round,
    );
  const patches = combatants.flatMap((x) => {
    const patch: TurnPatch = {};
    const dead = dying.get(x.id);
    if (dead) patch.downed = dead;
    let conditions = x.conditions;
    if (x.id === currentId) conditions = conditions.filter((c) => c !== "Hesitante");
    const durations = Object.entries(parseDurations(x.condition_durations));
    if (next.round !== round && durations.length > 0) {
      const expired = durations.filter(([, left]) => left <= 1).map(([name]) => name);
      conditions = conditions.filter((c) => !expired.includes(c));
      patch.condition_durations = Object.fromEntries(
        durations.filter(([, left]) => left > 1).map(([name, left]) => [name, left - 1]),
      );
    }
    // Agiu sob domínio, ou caiu: a mente volta a ser hostil.
    if (isDominated(x) && (x.id === currentId || x.hp_current <= 0)) {
      conditions = conditions.filter((c) => c !== DOMINATED);
      patch.controller_id = null;
    }
    if (conditions.length !== x.conditions.length) patch.conditions = conditions;
    if (x.id === next.currentId && x.defending) patch.defending = false;
    return Object.keys(patch).length > 0 ? [{ id: x.id, patch }] : [];
  });
  return { ...next, patches };
}

/** Volta a vez para o anterior (sem nunca ir abaixo da rodada 1). */
export function previousTurn(order: TurnSlot[], currentId: string | null, round: number) {
  if (order.length === 0) return { currentId: null, round };
  const alive = order.some((s) => !s.out);
  const start = order.findIndex((s) => s.id === currentId);
  if (start === -1) return { currentId: order[0]!.id, round };
  let idx = start;
  let prevRound = round;
  for (let i = 0; i < order.length; i++) {
    idx -= 1;
    if (idx < 0) {
      if (prevRound <= 1) return { currentId: order[start]!.id, round };
      idx = order.length - 1;
      prevRound -= 1;
    }
    if (!alive || !order[idx]!.out) break;
  }
  return { currentId: order[idx]!.id, round: prevRound };
}

/** Dano tira PV, cura devolve. Nunca abaixo de 0 nem acima do máximo. */
export function changeHp(current: number, delta: number, max: number) {
  return Math.min(max, Math.max(0, current + delta));
}

/** "Cão", "Cão 2", "Cão 3"… para vários monstros iguais no mesmo combate. */
export function uniqueName(base: string, taken: string[]) {
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/** Soma dos bônus que os itens da mochila dão para uma skill. */
export function itemBonusFor(
  items: { character_id: string; skill_bonuses: unknown }[],
  characterId: string,
  skillKey: string,
) {
  let sum = 0;
  for (const it of items) {
    if (it.character_id !== characterId) continue;
    const b = (it.skill_bonuses ?? {}) as Record<string, unknown>;
    const v = Number(b[skillKey]);
    if (Number.isFinite(v)) sum += v;
  }
  return sum;
}

/**
 * Valor que entra na rolagem: atributo + pontos extras + itens + cicatrizes + fungo, menos fome, sede,
 * infecção, exaustão, cabeça ferida e sanidade no limite.
 * Única fonte desse cálculo para todas as telas.
 */
export function skillValueFor(
  group: Pick<CombatGroupData, "characters" | "skills" | "backpack" | "body">,
  characterId: string,
  skillKey: string,
) {
  const skill = ALL_SKILLS.find((s) => s.key === skillKey);
  const character = group.characters.find((c) => c.id === characterId);
  if (!skill || !character) return 0;
  const bonus =
    group.skills.find((s) => s.character_id === characterId && s.skill_key === skillKey)?.bonus ??
    0;
  return (
    skillTotal(character[skill.attribute], bonus) +
    itemBonusFor(
      (group.backpack ?? []).filter((item) => itemReacts(item, character)),
      characterId,
      skillKey,
    ) +
    survivalSkillPenalty(character.hunger_state, character.thirst_state, skillKey) -
    (skill.attribute === "intelecto" || skill.attribute === "psique"
      ? woundPenalties(characterWounds(group.body, characterId)).mental
      : 0) -
    (skill.attribute === "psique" ? lowSanityPenalty(character) : 0) +
    scarBonus(character, skillKey) +
    infectionBonus(character, skillKey) +
    perkBonus(character, skillKey) -
    (character.energia_atual <= 0 ? 2 : 0)
  );
}

// ---------- Ataques, esquiva, armas e movimento ----------

/** Casas que alguém anda por turno = nível de Motor (mínimo 1). */
export const moveRangeFor = (motor: number | null | undefined) => Math.max(1, motor ?? 1);

/** Casas por turno de um monstro sem Motor definido. */
export const MONSTER_DEFAULT_MOVE = 3;

/**
 * Casas por turno de um monstro: o próprio Motor. Monstro sem Motor definido anda
 * MONSTER_DEFAULT_MOVE; o banco cria todo monstro com Motor 1, então 1 conta como "não definido".
 */
export const monsterMoveRange = (motor: number | null | undefined) =>
  motor != null && motor > 1 ? motor : MONSTER_DEFAULT_MOVE;

/** Casas que ainda dá para andar nesta rodada; null = sem limite (fora de combate). */
export function stepsLeft(
  who: { moved_round: number | null; moved_steps?: number | null },
  round: number,
  combatActive: boolean,
  range: number,
) {
  if (!combatActive) return null;
  return who.moved_round === round ? Math.max(0, range - (who.moved_steps ?? 0)) : range;
}

/** Defender dá +2 na defesa e na esquiva até o próximo turno. */
export const DEFEND_BONUS = 2;

/** Skill rolada na esquiva. */
export const DODGE_SKILL = "velocidade_reacao";

/**
 * Ataque não crítico que acertou: para desviar é preciso PASSAR do ataque (empate não basta).
 * "half" = de raspão, metade do dano e nenhum efeito; "full" = duplo 6, desvia de tudo.
 */
export function dodgeOutcome(attackTotal: number, dodge: RollResult): "none" | "half" | "full" {
  if (dodge.dice[0] === 6 && dodge.dice[1] === 6) return "full";
  return dodge.total > attackTotal ? "half" : "none";
}

/** Base dos testes contra perícia ou mental do alvo, a mesma da defesa (7 + Motor). */
export const RESIST_BASE = 7;

/** Mental de monstro que o mestre ainda não definiu. */
export const MONSTER_DEFAULT_MENTAL = 3;

/**
 * Mental de um monstro: o maior entre Intelecto e Psique. O banco cria todo monstro com os dois
 * em 1, então 1 e 1 contam como "não definido".
 */
export function monsterMental(m: { intelecto?: number; psique?: number } | null | undefined) {
  const best = Math.max(m?.intelecto ?? 1, m?.psique ?? 1);
  return best > 1 ? best : MONSTER_DEFAULT_MENTAL;
}

/**
 * Rola de 2 a 4 d6 para acertar e fica com os 2 maiores: duplo 6 acerta, duplo 1 erra.
 * `critFrom` é a menor soma dos dois dados que já vale como crítico (12 = só duplo 6).
 */
export function rollHit(
  hitDice: number,
  modifier: number,
  difficulty: number | null,
  critFrom = 12,
): RollResult {
  const [a = 1, b = 1] = Array.from({ length: clampHitDice(hitDice) }, () => rollD6()).sort(
    (x, y) => y - x,
  );
  const roll = resolveRoll([a, b], modifier, difficulty);
  return a + b >= critFrom ? { ...roll, outcome: "critical-success" } : roll;
}

export function rollDamage(d: { count: number; sides: number; bonus: number }, rnd = Math.random) {
  let total = d.bonus;
  for (let i = 0; i < d.count; i++) total += Math.floor(rnd() * d.sides) + 1;
  return Math.max(1, total);
}

/** Arma gasta `cost` usos (munição ou durabilidade), normalmente 1. usesMax 0 = sem limite. */
export function consumeUse(usesCurrent: number, usesMax: number, cost = 1) {
  if (usesMax <= 0) return { ok: true, next: usesCurrent };
  if (usesCurrent < cost) return { ok: false, next: Math.max(0, usesCurrent) };
  return { ok: true, next: usesCurrent - cost };
}

export type AttackOption = {
  id: string;
  name: string;
  kind: "basic" | "weapon" | "custom";
  /** Skill rolada no acerto: define quais ajustes de dificuldade do mestre valem. */
  skillKey?: string;
  /** Bônus para acertar (skill + modificador). */
  hitBonus: number;
  /** Quantos d6 rola para acertar (2 a 4; valem os 2 maiores). */
  hitDice: number;
  range: number;
  damage: { count: number; sides: number; bonus: number };
  weaponId?: string;
  imageUrl?: string;
  usesCurrent?: number;
  usesMax?: number;
  note?: string;
  effectCondition?: EffectCondition;
  defenseDebuff?: number;
  energyCost?: number;
  resistanceType?: "Defesa" | "Vontade" | "Esquiva";
  durationRounds?: number;
  reach?: "corpo-a-corpo" | "distancia" | "adjacente" | "area";
  damageType?: "Físico" | "Mágico" | "Mental" | "Social/Moral";
  turnsCost?: number;
  /** Características da arma: decidem os golpes possíveis. */
  traits?: WeaponTrait[];
  twoHands?: boolean;
  /** Menor soma dos dois dados que já é crítico (padrão 12). */
  critFrom?: number;
  /** Dano a mais só no crítico, somado ao do crítico comum. */
  critBonus?: number;
  /** Quem é atingido fica também Infectado, além do efeito do golpe. */
  infects?: boolean;
  /** Mira Fúngica: a cabeça de um contaminado não é mais difícil de acertar. */
  findsInfected?: boolean;
  /** Esporo Dominador: libera os golpes que dominam. */
  commands?: boolean;
  /** Valor de Sugestão de quem ataca: dominar é mente contra mente. */
  mindBonus?: number;
  /** Se acertar, o monstro obedece a quem atacou no próximo turno dele. */
  dominates?: boolean;
  /** Arma com peça de fungo: duplo 1 custa sanidade a quem ataca. */
  living?: boolean;
  /** Quantas casas o alvo é empurrado quando o ataque acerta. */
  push?: number;
  /** Quantos usos da arma o ataque gasta (padrão 1). */
  usesCost?: number;
  /** Só causa o efeito, sem tirar PV. */
  noDamage?: boolean;
};

/** Soco e Chute: todo jogador já começa com eles, baseados no Físico. */
export function basicAttacks(
  fisico: number,
  socoSkill: number,
  chuteSkill: number,
): AttackOption[] {
  const strength = Math.floor(fisico / 3);
  return [
    {
      id: "soco",
      name: "👊 Soco",
      kind: "basic",
      skillKey: "ferramenta_fisica",
      hitBonus: socoSkill,
      hitDice: 2,
      range: 1,
      damage: { count: 1, sides: 6, bonus: strength },
      note: "Ferramenta Física",
    },
    {
      id: "chute",
      name: "🦵 Chute",
      kind: "basic",
      skillKey: "vigor",
      hitBonus: chuteSkill - 1,
      hitDice: 2,
      range: 1,
      damage: { count: 1, sides: 6, bonus: strength + 1 },
      note: "Vigor −1, mais forte",
    },
  ];
}

const isHeldBy = (w: { character_id: string; hand_slot: string } | undefined, id: string) =>
  !!w && w.character_id === id && w.hand_slot !== "ground";
const addDamage = (d: AttackOption["damage"], bonus: number) => ({ ...d, bonus: d.bonus + bonus });

/** Peça viva não desperta na mão de quem não tem fungo. */
export const awakeWeapon = (w: Weapon, owner: { fungus?: string | null }): Weapon =>
  isFungusFree(owner) && w.mods
    ? { ...w, mods: w.mods.filter((key) => !modByKey(key)?.fungal) }
    : w;

/**
 * Menu de ataques de um personagem: Soco e Chute (sempre), as armas do arsenal (acerto pela skill
 * ligada à arma, alcance e usos da própria arma) e os ataques especiais já aprovados pelo mestre.
 */
export function attackOptionsForCharacter(
  group: CombatGroupData,
  characterId: string,
): AttackOption[] {
  const character = group.characters.find((c) => c.id === characterId);
  if (!character) return [];
  const options = basicAttacks(
    character.fisico,
    skillValueFor(group, characterId, "ferramenta_fisica"),
    skillValueFor(group, characterId, "vigor"),
  );
  const weapons = (group.weapons ?? [])
    .filter((w) => w.character_id === characterId)
    .map((w) => awakeWeapon(w, character));
  for (const w of weapons) {
    if (isCustomAttack(w)) {
      const attack = parseWeaponToAttack(w);
      if (attack.status !== "approved") continue;
      // Ataque ligado a uma arma: só com ela na mão, com as melhorias e a munição dela.
      const linked = attack.linkedWeaponId
        ? weapons.find((x) => x.id === attack.linkedWeaponId)
        : undefined;
      if (attack.linkedWeaponId && !isHeldBy(linked, characterId)) continue;
      const fx = linked ? modEffects(linked) : null;
      const damageFormula = (w.damage ?? "").replace(
        /(força|destreza|intelecto|empatia)/gi,
        (attribute) => {
          const values: Record<string, number> = {
            força: character.fisico,
            destreza: character.motor,
            intelecto: character.intelecto,
            empatia: character.psique,
          };
          return String(values[attribute.toLocaleLowerCase("pt-BR")] ?? 0);
        },
      );
      const slowAccuracyBonus = slowActionAccuracyBonus(attack.turnsCost);
      options.push({
        id: w.id,
        name: `✨ ${attack.name}`,
        kind: "custom",
        skillKey: attack.skillKey,
        hitBonus:
          skillValueFor(group, characterId, attack.skillKey) +
          (attack.accuracy ?? 0) +
          slowAccuracyBonus +
          (fx?.hit ?? 0),
        hitDice: attack.diceCount,
        range: attack.range + (attack.range > 1 ? (fx?.range ?? 0) : 0),
        turnsCost: attack.turnsCost,
        damage: addDamage(parseDamage(damageFormula), fx?.damage ?? 0),
        energyCost: attack.energyCost,
        resistanceType: attack.resistanceType,
        durationRounds: attack.durationRounds,
        reach: attack.reach,
        damageType: attack.damageType,
        ...(linked && fx
          ? {
              weaponId: linked.id,
              usesCurrent: linked.uses_current,
              usesMax: fx.usesMax,
              ...fx.crit,
              ...fx.living,
            }
          : {}),
        note: [
          linked ? `com ${linked.name}` : "",
          `${attack.reach} · ${attack.damageType} · resist. ${attack.resistanceType}`,
          attack.turnsCost > 1 ? `${attack.turnsCost} turnos · +${slowAccuracyBonus} precisão` : "",
        ]
          .filter(Boolean)
          .join(" · "),
        ...(attack.effectCondition !== undefined
          ? { effectCondition: attack.effectCondition }
          : {}),
        ...(attack.defenseDebuff !== undefined ? { defenseDebuff: attack.defenseDebuff } : {}),
      });
      continue;
    }
    if (w.hand_slot === "ground") continue;
    const handLabel: Record<string, string> = {
      right: "mão principal direita",
      left: "mão principal esquerda",
      offhand: "mão secundária",
      two_hands: "duas mãos",
    };
    const fx = modEffects(w);
    const modded = moddedWeapon(w);
    const traits = weaponTraits(modded);
    const weaponNote = [
      w.weapon_type,
      handLabel[w.hand_slot] ?? "",
      traits.includes("critico") ? "crítico 11+" : "",
      traits.includes("atordoa") ? "atordoa" : "",
      ...fx.names,
    ]
      .filter(Boolean)
      .join(" · ");
    options.push({
      id: w.id,
      name: w.name,
      kind: "weapon",
      skillKey: w.skill_key,
      hitBonus: skillValueFor(group, characterId, w.skill_key) + fx.hit,
      hitDice: 2,
      range: Math.max(1, modded.range),
      damage: parseDamage(modded.damage),
      weaponId: w.id,
      imageUrl: w.image_url,
      ...(weaponNote ? { note: weaponNote } : {}),
      usesCurrent: w.uses_current,
      usesMax: modded.uses_max,
      traits,
      twoHands: w.hand_slot === "two_hands",
      ...(traits.includes("critico") ? { critFrom: 11 } : {}),
      ...(traits.includes("atordoa")
        ? { effectCondition: "stunned" as const, durationRounds: 2 }
        : {}),
      ...fx.crit,
      ...fx.living,
      ...("commands" in fx.living
        ? { mindBonus: skillValueFor(group, characterId, "sugestao") }
        : {}),
    });
  }
  const levelBonus = levelDamageBonus(character.level);
  const strength = talentLevel(character, "forca");
  const eagle = eagleRange(character);
  return options.map((o) => {
    // Golpe especial ligado a uma arma segue o tipo dela.
    const held = weapons.find((w) => w.id === o.weaponId);
    const melee = o.kind === "basic" || (!!held && weaponKind(weaponTraits(held)) === "corpo");
    const force = melee ? strength : 0;
    const reach = !melee && isShot(o, 2) ? eagle : 0;
    const bonus = levelBonus + force;
    if (!bonus && !reach) return o;
    return {
      ...o,
      range: o.range + reach,
      damage: { ...o.damage, bonus: o.damage.bonus + bonus },
      note: [
        o.note,
        levelBonus > 0 ? `+${levelBonus} dano (nível ${character.level})` : "",
        force > 0 ? `+${force} dano (Força Bruta)` : "",
        reach > 0 ? `+${reach} alcance (Olhos de Águia)` : "",
      ]
        .filter(Boolean)
        .join(" · "),
    };
  });
}

/** Dano escrito no texto do ataque do monstro ("Mordida (2d6+3)"). */
const DAMAGE_IN_TEXT = /\d*d\d+(?:\s*[+-]\s*\d+)?/i;

/**
 * Menu de ataques de um monstro: os do bestiário (acerto = bônus de ataque do monstro no combate)
 * ou, sem nenhum cadastrado, um ataque simples de 1d6. Ataque contra Vontade é mental contra
 * mental: acerta com o mental do monstro, não com o bônus de ataque.
 */
export function attackOptionsForMonster(
  monsterId: string | null,
  rawAttacks: string | null | undefined,
  attackBonus: number,
  mental = MONSTER_DEFAULT_MENTAL,
): AttackOption[] {
  const attacks = monsterId ? parseMonsterAttacks(monsterId, rawAttacks) : [];
  if (attacks.length === 0) {
    return [
      {
        id: "ataque",
        name: "⚔️ Ataque",
        kind: "basic",
        hitBonus: attackBonus,
        hitDice: 2,
        range: 1,
        damage: parseDamage(null),
      },
    ];
  }
  return attacks.map((a) => {
    const slowAccuracyBonus = slowActionAccuracyBonus(a.turnsCost);
    const handLabel = a.handSlot
      ? {
          right: "mão principal direita",
          left: "mão principal esquerda",
          offhand: "mão secundária",
          two_hands: "duas mãos",
          none: "",
        }[a.handSlot]
      : "";
    return {
      id: a.id,
      name: a.name,
      kind: "custom" as const,
      hitBonus:
        (a.resistanceType === "Vontade" ? mental : attackBonus) +
        slowAccuracyBonus +
        (a.accuracy ?? 0),
      hitDice: 2,
      range: Math.max(1, a.range),
      turnsCost: a.turnsCost,
      damage: parseDamage(
        (!a.ownDamage && a.description.match(DAMAGE_IN_TEXT)?.[0]) || a.damageFormula,
      ),
      resistanceType: a.resistanceType,
      durationRounds: a.durationRounds,
      reach: a.reach,
      damageType: a.damageType,
      note: [
        `${a.reach} · ${a.damageType}${handLabel ? ` · ${handLabel}` : ""}`,
        a.turnsCost > 1 ? `${a.turnsCost} turnos · +${slowAccuracyBonus} precisão` : "",
      ]
        .filter(Boolean)
        .join(" · "),
      ...(a.effectCondition !== undefined ? { effectCondition: a.effectCondition } : {}),
      ...(a.defenseDebuff !== undefined ? { defenseDebuff: a.defenseDebuff } : {}),
    };
  });
}

/** PV e defesa iniciais de um jogador ao entrar no combate (editáveis depois). */
export function playerCombatStats(
  fisico: number,
  motor: number,
  fungus: string | null | undefined = "base",
) {
  return { hp: fungusFreeHp(8 + 2 * fisico, { fungus }), defense: 7 + motor };
}

/** Skills que os jogadores usam para atacar. */
export const ATTACK_SKILLS = [
  { key: "ferramenta_fisica", name: "Ferramenta Física (corpo a corpo)" },
  { key: "coordenacao_motora", name: "Coordenação Motora (à distância)" },
] as const;

// ---------- Mapa de batalha ----------

export const TERRAINS = [
  { key: "wall", name: "Parede", blocks: true },
  { key: "cover", name: "Cobertura", blocks: false },
  { key: "water", name: "Água", blocks: false },
  { key: "grass", name: "Mato", blocks: false },
  { key: "danger", name: "Perigo", blocks: false },
] as const;
export type TerrainKey = (typeof TERRAINS)[number]["key"];
export type Terrain = Record<string, TerrainKey>;

export const MAP_LIMITS = { min: 4, max: 40 } as const;

export const cellKey = (x: number, y: number) => `${x},${y}`;

/** Pode pisar aqui? Dentro do mapa, sem parede e sem outra peça. */
export function canMoveTo(
  x: number,
  y: number,
  cols: number,
  rows: number,
  terrain: Terrain,
  occupied: Set<string>,
) {
  if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
  const t = terrain[cellKey(x, y)];
  if (t && TERRAINS.find((d) => d.key === t)?.blocks) return false;
  return !occupied.has(cellKey(x, y));
}

/**
 * Passos para chegar numa casa sem atravessar parede nem porta fechada (nem pela quina entre duas).
 * Passar por pessoas é permitido. null quando não há caminho.
 */
export function walkSteps(
  from: { x: number; y: number },
  to: { x: number; y: number },
  cols: number,
  rows: number,
  terrain: Terrain,
): number | null {
  return walkReach(from, cols, rows, terrain).get(cellKey(to.x, to.y)) ?? null;
}

/** Todas as casas alcançáveis (pelas mesmas regras) e quantos passos cada uma pede. */
export function walkReach(
  from: { x: number; y: number },
  cols: number,
  rows: number,
  terrain: Terrain,
  max = Infinity,
): Map<string, number> {
  const open = (x: number, y: number) => canMoveTo(x, y, cols, rows, terrain, new Set());
  const seen = new Map([[cellKey(from.x, from.y), 0]]);
  let edge = [from];
  for (let steps = 1; edge.length && steps <= max; steps++) {
    const next: typeof edge = [];
    for (const c of edge)
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const x = c.x + dx, y = c.y + dy, key = cellKey(x, y);
          if (seen.has(key) || !open(x, y)) continue;
          if (dx && dy && !open(c.x + dx, c.y) && !open(c.x, c.y + dy)) continue;
          seen.set(key, steps);
          next.push({ x, y });
        }
    edge = next;
  }
  return seen;
}

export function intimidationRetreatCell(
  attacker: { x: number; y: number },
  target: { x: number; y: number },
  cols: number,
  rows: number,
  terrain: Terrain,
  occupied: Set<string>,
) {
  const dx = Math.sign(target.x - attacker.x);
  const dy = Math.sign(target.y - attacker.y);
  if (dx === 0 && dy === 0) return null;
  const next = { x: target.x + dx, y: target.y + dy };
  // Como no movimento: ninguém passa pela quina entre duas paredes.
  const open = (x: number, y: number) => canMoveTo(x, y, cols, rows, terrain, new Set());
  if (dx && dy && !open(next.x, target.y) && !open(target.x, next.y)) return null;
  return canMoveTo(next.x, next.y, cols, rows, terrain, occupied) ? next : null;
}

/** Empurra o alvo para longe do atacante, casa por casa, até bater em algo. null = nem saiu do lugar. */
export function pushedCell(
  attacker: { x: number; y: number },
  target: { x: number; y: number },
  steps: number,
  cols: number,
  rows: number,
  terrain: Terrain,
  occupied: Set<string>,
) {
  let cell = target;
  let moved = 0;
  while (moved < steps) {
    const next = intimidationRetreatCell(attacker, cell, cols, rows, terrain, occupied);
    if (!next) break;
    cell = next;
    moved += 1;
  }
  return moved > 0 ? { ...cell, moved } : null;
}

/** Primeira casa livre: jogadores entram pela esquerda, monstros pela direita. */
export function findFreeCell(
  cols: number,
  rows: number,
  terrain: Terrain,
  occupied: Set<string>,
  side: "left" | "right",
) {
  for (let i = 0; i < cols; i++) {
    const x = side === "left" ? i : cols - 1 - i;
    for (let y = 0; y < rows; y++)
      if (canMoveTo(x, y, cols, rows, terrain, occupied)) return { x, y };
  }
  return null;
}

/** Casas cobertas pela névoa (só o mestre enxerga o que tem embaixo). */
export type Fog = Record<string, boolean>;
export type TileImages = Record<string, string>;

export const isFogged = (fog: Fog, x: number, y: number) => Boolean(fog[cellKey(x, y)]);

/** Jogador vê um rosto no mapa? O mestre vê tudo; o jogador sempre vê o próprio. */
export function tokenVisible(
  fog: Fog,
  x: number,
  y: number,
  viewerIsMaster: boolean,
  isMine: boolean,
) {
  return viewerIsMaster || isMine || !isFogged(fog, x, y);
}

/** Cobre (ou revela) o mapa inteiro de névoa. */
export function fillFog(cols: number, rows: number): Fog {
  const out: Fog = {};
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) out[cellKey(x, y)] = true;
  return out;
}

// ---------- Lados do combate ----------

type Fighter = { kind: string; controller_id?: string | null };
/** NPC entregue a um jogador luta do lado dos jogadores. */
export const isPartySide = (x: Fighter) => x.kind === "character" || !!x.controller_id;
export const sameSide = (a: Fighter, b: Fighter) => isPartySide(a) === isPartySide(b);
/** Quem comanda: o dono do personagem ou o jogador que recebeu o NPC. */
export const commandedBy = (
  x: { character_id: string | null; controller_id?: string | null },
  characterId: string | null,
) => !!characterId && (x.character_id === characterId || x.controller_id === characterId);

/** Junta ações iguais em sequência: "pegou arroz ×3". */
export function groupEvents<T extends { character_name: string; description: string }>(events: T[]) {
  const out: { event: T; times: number }[] = [];
  for (const event of events) {
    const last = out.at(-1);
    if (
      last?.event.description === event.description &&
      last.event.character_name === event.character_name
    )
      last.times += 1;
    else out.push({ event, times: 1 });
  }
  return out;
}
