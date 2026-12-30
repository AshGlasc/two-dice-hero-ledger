import { damageText, parseDamage } from "@/lib/damage";
import type { Weapon } from "@/lib/rpg-queries";
import { weaponKind, weaponTraits } from "@/lib/weapon-traits";

/** Peças que melhoram uma arma. Ficam em `weapons.mods`; na mochila, em `backpack_items.mod_key`. */
export const WEAPON_MODS = [
  {
    key: "neural",
    name: "Empunhadura Neural",
    text: "+1 para acertar",
    fits: "qualquer arma",
    description: "Placa fina que lê o pulso e corrige a mão antes do erro.",
    fungal: false,
  },
  {
    key: "fio",
    name: "Fio Monomolecular",
    text: "+1 de dano",
    fits: "armas corpo a corpo",
    description: "Uma linha que quase não existe. Não passe o dedo para conferir.",
    fungal: false,
  },
  {
    key: "balistica",
    name: "Balística Adaptativa",
    text: "crítico com 11 ou 12, e o crítico causa +3",
    fits: "armas de fogo",
    description: "Munição comum, trajetória corrigida no ar. A Halvorsen nega que exista.",
    fungal: false,
  },
  {
    key: "mira",
    name: "Mira Óptica Halvorsen",
    text: "+3 casas de alcance",
    fits: "armas de fogo",
    description: "Lente de segurança privada. O número de série ainda responde a alguém.",
    fungal: false,
  },
  {
    key: "pente",
    name: "Pente Estendido",
    text: "+50% de munição",
    fits: "armas com munição",
    description: "Peça de oficina de fundo de quintal. Encaixa com um tapa.",
    fungal: false,
  },
  {
    key: "supressor",
    name: "Supressor",
    text: "a arma fica Silenciosa",
    fits: "armas de fogo",
    description: "Tubo preto e pesado. Quem ouve acha que foi uma porta.",
    fungal: false,
  },
  {
    key: "micelio",
    name: "Micélio Faminto",
    text: "+2 de dano",
    fits: "qualquer arma",
    description: "Fios brancos que se fecham no metal. Eles puxam na direção do ferimento.",
    fungal: true,
  },
  {
    key: "esporos",
    name: "Esporos",
    text: "quem é atingido fica Infectado por 2 rodadas",
    fits: "qualquer arma",
    description: "Um pó que não cai no chão. Fica parado no ar, esperando alguém respirar.",
    fungal: true,
  },
  {
    key: "raiz",
    name: "Raiz Viva",
    text: "a arma não cai da mão",
    fits: "qualquer arma",
    description: "Ela cresce em volta dos dedos. Soltar é uma decisão dos dois.",
    fungal: true,
  },
  {
    key: "mira_viva",
    name: "Mira Fúngica",
    text: "a cabeça de contaminados deixa de ser mais difícil de acertar",
    fits: "armas de fogo",
    description: "Um olho pálido no lugar da lente. Ele reconhece os seus.",
    fungal: true,
  },
  {
    key: "sangue",
    name: "Carregador de Sangue",
    text: "em combate, 2 PV viram até 3 munições, sem gastar a vez",
    fits: "armas de fogo com munição",
    description: "Raízes finas do pente até o pulso. A arma bebe antes de atirar.",
    fungal: true,
  },
  {
    key: "dominador",
    name: "Esporo Dominador",
    text: "libera golpes que dominam um monstro por um turno, prendem ou cegam",
    fits: "qualquer arma",
    description: "Um botão pálido que pulsa junto com quem está do outro lado.",
    fungal: true,
  },
] as const;
export type WeaponMod = (typeof WEAPON_MODS)[number];
export type ModKey = WeaponMod["key"];

/** Enxertos crescem na própria arma, por quem despertou a melhoria (`graftPerk`), e morrem ao ser tirados. */
export const GRAFTS: ModKey[] = ["mira_viva", "sangue", "dominador"];
export const isGraft = (key: ModKey) => GRAFTS.includes(key);
/** Melhoria da árvore do fungo que faz cada enxerto crescer. */
export const graftPerk = (key: ModKey) => (key === "dominador" ? "dominio" : "enxerto");

export const BLOOD_HP = 2;
export const BLOOD_AMMO = 3;

/** Arma de perto não tem pente: o que se gasta é a durabilidade. */
export const reloadName = (w: { range: number }) => (w.range > 1 ? "Recarregar" : "Consertar");

/** Munição depois de beber sangue; null = não dá (pente cheio, PV no fim, sem o enxerto). */
export function bloodReload(w: Moddable & { uses_current: number }, hp: number): number | null {
  if (!modsOf(w).some((m) => m.key === "sangue") || !modFits(w, "sangue")) return null;
  const max = modEffects(w).usesMax;
  if (w.uses_current >= max || hp <= BLOOD_HP) return null;
  return Math.min(max, w.uses_current + BLOOD_AMMO);
}

export const MOD_SLOTS = 2;
/** Sanidade que custa instalar uma peça de fungo, e tirar duplo 1 com a arma viva. */
export const FUNGAL_SANITY = 1;
export const INFECTED_ROUNDS = 2;
/** Quanto Infectado tira do mental. */
export const INFECTED_MENTAL = 2;
/** Pontos a mais no orçamento de um ataque especial ligado a uma arma. */
export const LINKED_ATTACK_POINTS = 1;

export const modByKey = (key: string | null | undefined): WeaponMod | undefined =>
  WEAPON_MODS.find((m) => m.key === key);

type Moddable = Pick<Weapon, "name" | "range" | "uses_max" | "damage"> & {
  traits?: string[] | null;
  mods?: string[] | null;
  hand_slot?: string;
};

/** Antes da migração 0035 a coluna não vem na linha: tudo sobre melhorias fica escondido. */
export const hasMods = (w: object) => "mods" in w;

/** O mestre já liberou o fungo? Sem a coluna, continua trancado. */
export const fungusUnlocked = (settings: unknown) =>
  (settings as { fungus_unlocked?: unknown } | null | undefined)?.fungus_unlocked === true;

/** Peça ou item de fungo não aparece nas listas de entrega enquanto o mestre não libera. */
export const canDeliver = (
  item: { mod_key?: string | null; fungal?: boolean | null },
  unlocked: boolean,
) => unlocked || !(item.fungal || modByKey(item.mod_key)?.fungal);

export const modsOf = (w: Moddable): WeaponMod[] =>
  WEAPON_MODS.filter((m) => w.mods?.includes(m.key));

/** A peça combina com esta arma? */
export function modFits(w: Moddable, key: ModKey): boolean {
  const traits = weaponTraits(w);
  const kind = weaponKind(traits);
  switch (key) {
    case "fio":
      return kind === "corpo";
    case "balistica":
    case "mira":
    case "mira_viva":
      return kind === "fogo";
    case "sangue":
      return kind === "fogo" && w.uses_max > 0;
    case "supressor":
      return kind === "fogo" && !traits.includes("silenciosa");
    case "pente":
      return kind !== "corpo" && w.uses_max > 0;
    default:
      return true;
  }
}

/** Por que a peça não entra nesta arma; null = pode instalar. */
export function installBlock(w: Moddable, mod: WeaponMod): string | null {
  if (w.hand_slot === "ground") return "está no chão";
  const installed = modsOf(w);
  if (installed.some((m) => m.key === mod.key)) return "já tem esta melhoria";
  if (!modFits(w, mod.key)) return `só serve em ${mod.fits}`;
  if (installed.length >= MOD_SLOTS) return `já tem ${MOD_SLOTS} melhorias`;
  if (mod.fungal && installed.some((m) => m.fungal)) return "já tem uma peça viva";
  return null;
}

/** O que as melhorias mudam num ataque. Peça que deixou de combinar com a arma não faz nada. */
export function modEffects(w: Moddable) {
  const active = modsOf(w).filter((m) => modFits(w, m.key));
  const has = (key: ModKey) => active.some((m) => m.key === key);
  return {
    names: active.map((m) => m.name),
    hit: has("neural") ? 1 : 0,
    damage: (has("fio") ? 1 : 0) + (has("micelio") ? 2 : 0),
    range: has("mira") ? 3 : 0,
    usesMax: has("pente") ? Math.ceil(w.uses_max * 1.5) : w.uses_max,
    crit: has("balistica") ? { critFrom: 11, critBonus: 3 } : {},
    silent: has("supressor"),
    /** O que só a arma viva faz. */
    living: {
      ...(has("esporos") ? { infects: true } : {}),
      ...(has("mira_viva") ? { findsInfected: true } : {}),
      ...(has("dominador") ? { commands: true } : {}),
      ...(active.some((m) => m.fungal) ? { living: true } : {}),
    },
  };
}

/** Arma já com alcance, munição, dano e silêncio das melhorias; as outras mudanças são do ataque. */
export function moddedWeapon<T extends Moddable>(w: T): T {
  const fx = modEffects(w);
  if (fx.names.length === 0) return w;
  const damage = parseDamage(w.damage);
  return {
    ...w,
    // O tipo é deduzido antes de o alcance mudar.
    traits: [...weaponTraits(w), ...(fx.silent ? ["silenciosa"] : [])],
    range: w.range + fx.range,
    uses_max: fx.usesMax,
    damage: fx.damage ? damageText({ ...damage, bonus: damage.bonus + fx.damage }) : w.damage,
  };
}

/** Raiz Viva: a arma não é derrubada. */
export const keepsGrip = (w: Moddable) => modsOf(w).some((m) => m.key === "raiz");
