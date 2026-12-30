import type { AttackOption } from "@/lib/combat";

/** Quanto dura, em rodadas, a condição causada por um golpe. */
export const MANEUVER_ROUNDS = 2;

type Maneuver = {
  key: string;
  name: string;
  energy: number;
  /** Texto curto para o jogador. */
  text: string;
  fits: (o: AttackOption) => boolean;
  /** Característica da arma que barateia o golpe em 1. */
  discount?: "corte_facil" | "rasteira_facil";
  change: (o: AttackOption) => Partial<AttackOption>;
};

const has = (o: AttackOption, trait: string) => !!o.traits?.some((t) => t === trait);

const DOMINATE_ENERGY = 4;
const DOMINATE_TEXT =
  "Sem dano. Sugestão contra a mente do alvo: se vencer, o próximo turno do monstro obedece a quem atacou. Cada monstro só cede uma vez por combate.";
/** Mente contra mente: a perícia da arma não conta, nem a característica de atordoar. */
const dominate = (o: AttackOption): Partial<AttackOption> => ({
  dominates: true,
  hitBonus: o.mindBonus ?? 0,
  skillKey: "sugestao",
  resistanceType: "Vontade",
  damageType: "Mental",
  effectCondition: "none",
  noDamage: true,
  infects: false,
  // Crítico da arma não vence mente: só o duplo 6.
  critFrom: 12,
  // Duplo 1 em Sugestão já cobra sanidade: não cobra duas vezes.
  living: false,
});

/** Golpes opcionais de quem ataca com uma arma: um por ataque, pagos com energia. */
export const MANEUVERS: Maneuver[] = [
  {
    key: "pesado",
    name: "Golpe Pesado",
    energy: 1,
    text: "−2 para acertar, +3 de dano.",
    fits: (o) => has(o, "corpo"),
    change: (o) => ({
      hitBonus: o.hitBonus - 2,
      damage: { ...o.damage, bonus: o.damage.bonus + 3 },
    }),
  },
  {
    key: "mira",
    name: "Mira Firme",
    energy: 1,
    text: "+2 para acertar.",
    fits: (o) => has(o, "fogo"),
    change: (o) => ({ hitBonus: o.hitBonus + 2 }),
  },
  {
    key: "rasteira",
    name: "Rasteira",
    energy: 2,
    text: "Se acertar, deixa Caído por até 2 rodadas.",
    fits: (o) => has(o, "corpo"),
    discount: "rasteira_facil",
    change: () => ({ effectCondition: "knocked_down", durationRounds: MANEUVER_ROUNDS }),
  },
  {
    key: "empurrao",
    name: "Empurrão",
    energy: 1,
    text: "Se acertar, afasta o alvo até 2 casas.",
    fits: (o) => has(o, "corpo"),
    change: () => ({ push: 2 }),
  },
  {
    key: "corte",
    name: "Corte Profundo",
    energy: 2,
    text: "Se acertar, deixa Sangrando por até 2 rodadas.",
    fits: (o) => has(o, "lamina"),
    discount: "corte_facil",
    change: () => ({ effectCondition: "bleeding", durationRounds: MANEUVER_ROUNDS }),
  },
  {
    key: "giro",
    name: "Giro",
    energy: 2,
    text: "Atinge também os inimigos a 1 casa do alvo.",
    fits: (o) => has(o, "corpo") && !!o.twoHands,
    change: () => ({ reach: "area" }),
  },
  {
    key: "rajada",
    name: "Rajada",
    energy: 2,
    text: "Atinge o alvo e os inimigos a 1 casa dele. Gasta 3 munições.",
    fits: (o) => has(o, "fogo") && has(o, "automatica"),
    change: () => ({ reach: "area", usesCost: 3 }),
  },
  {
    key: "aviso",
    name: "Tiro de Aviso",
    energy: 1,
    text: "Sem dano. Se acertar, deixa Amedrontado por até 2 rodadas.",
    fits: (o) => has(o, "fogo"),
    change: () => ({
      noDamage: true,
      effectCondition: "fear",
      durationRounds: MANEUVER_ROUNDS,
    }),
  },
  // Golpes do Esporo Dominador: um para dominar e um para prender ou cegar, conforme a arma.
  {
    key: "corte_dominador",
    name: "Corte Dominador",
    energy: DOMINATE_ENERGY,
    text: DOMINATE_TEXT,
    fits: (o) => !!o.commands && has(o, "corpo") && has(o, "lamina"),
    change: dominate,
  },
  {
    key: "golpe_dominador",
    name: "Golpe Dominador",
    energy: DOMINATE_ENERGY,
    text: DOMINATE_TEXT,
    fits: (o) => !!o.commands && has(o, "corpo") && !has(o, "lamina"),
    change: dominate,
  },
  {
    key: "disparo_dominador",
    name: "Disparo Dominador",
    energy: DOMINATE_ENERGY,
    text: DOMINATE_TEXT,
    fits: (o) => !!o.commands && has(o, "fogo"),
    change: dominate,
  },
  {
    key: "arremesso_dominador",
    name: "Arremesso Dominador",
    energy: DOMINATE_ENERGY,
    text: DOMINATE_TEXT,
    fits: (o) => !!o.commands && has(o, "distancia"),
    change: dominate,
  },
  {
    key: "raizes",
    name: "Raízes",
    energy: 2,
    text: "Dano normal. Se acertar, deixa Agarrado por até 2 rodadas.",
    fits: (o) => !!o.commands && has(o, "corpo"),
    change: () => ({ effectCondition: "grabbed", durationRounds: MANEUVER_ROUNDS }),
  },
  {
    key: "nuvem_branca",
    name: "Nuvem Branca",
    energy: 3,
    text: "Sem dano. Deixa Cego por até 2 rodadas o alvo e os inimigos a 1 casa dele.",
    fits: (o) => !!o.commands && !has(o, "corpo"),
    change: () => ({
      noDamage: true,
      reach: "area",
      effectCondition: "blind",
      durationRounds: MANEUVER_ROUNDS,
    }),
  },
];

export const maneuverCost = (m: Maneuver, o: AttackOption) =>
  m.energy - (m.discount && has(o, m.discount) ? 1 : 0);

export const maneuversFor = (o: AttackOption | undefined) =>
  o?.kind === "weapon" ? MANEUVERS.filter((m) => m.fits(o)) : [];

/** Ataque já com o golpe escolhido. Golpe que a arma não aceita é ignorado. */
export function applyManeuver(o: AttackOption, key: string | null): AttackOption {
  const m = maneuversFor(o).find((x) => x.key === key);
  if (!m) return o;
  return {
    ...o,
    ...m.change(o),
    name: `${o.name} · ${m.name}`,
    energyCost: (o.energyCost ?? 0) + maneuverCost(m, o),
  };
}
