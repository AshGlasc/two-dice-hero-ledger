import type { AttackOption } from "@/lib/combat";

export type FxKind =
  | "corte" | "contusao" | "soco" | "mordida" | "tiro" | "rajada" | "escopeta" | "flecha"
  | "explosao" | "fogo" | "choque" | "veneno" | "mental" | "magico"
  /** Golpes de arma com fungo. */
  | "dominio" | "raizes" | "nuvem"
  /** Acontecimentos que o mestre solta na cena. */
  | "ruido" | "infectado"
  /** Só o número: alvos secundários de um ataque em área. */
  | "numero";

type Cell = { x: number; y: number };
export type AttackFx = {
  kind: FxKind;
  /** null quando o atacante está escondido na névoa: não entrega de onde veio. */
  from: Cell | null;
  to: Cell;
  /** "area" mostra só a explosão, antes dos números de cada alvo. */
  outcome: "hit" | "crit" | "miss" | "dodge" | "area";
  damage: number;
  /** Solto pelo mestre, sem rolagem: aparece na hora. */
  scene?: boolean;
};

const BY_NAME: [RegExp, FxKind][] = [
  [/arma de fogo/, "tiro"],
  [/molotov|incendiari|lanca-chamas|\bfogo\b|\bchamas?\b/, "fogo"],
  [/granada|explos|\bbomba\b|dinamite|foguete/, "explosao"],
  [/choque|taser|eletric|\braio\b/, "choque"],
  [/veneno|\bgas\b|acido|toxic|esporo/, "veneno"],
  [/mord|dentada|presas/, "mordida"],
  [/escopeta|espingarda|shotgun|calibre 12/, "escopeta"],
  [/tiro de aviso|(rifle|fuzil) de caca/, "tiro"],
  [/rifle|fuzil|metralhadora|submetralhadora|rajada|\buzi\b|\bak\b/, "rajada"],
  [/\barco\b|flecha|\bbesta\b|zarabatana|dardo/, "flecha"],
  [/pistola|revolver|\btiro\b/, "tiro"],
  [/faca|facao|lamina|\bkeris\b|\bkris\b|golok|parang|espada|machado|navalha|punhal|adaga|\bgarras?\b|\bcorte\b|foice|karambit|celurit|tombak|\blanca\b/, "corte"],
  [/taco|bastao|martelo|\bcano\b|porrete|pe de cabra|marreta|\bbarra\b|corrente/, "contusao"],
  [/soco|chute|punho|cabecada|joelhada/, "soco"],
];

/** Escolhe o efeito pelo nome da arma; sem pista no nome, pelo tipo de dano e pelo alcance. */
export function fxKindFor(
  option: Pick<AttackOption, "name" | "range" | "damageType" | "effectCondition" | "reach" | "traits" | "dominates" | "noDamage">,
): FxKind {
  if (option.dominates) return "dominio";
  if (option.effectCondition === "grabbed") return "raizes";
  if (option.noDamage && option.effectCondition === "blind") return "nuvem";
  if (option.damageType === "Mental" || option.damageType === "Social/Moral") return "mental";
  const name = option.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  for (const [pattern, kind] of BY_NAME) if (pattern.test(name)) return kind;
  if (option.effectCondition === "burning") return "fogo";
  if (option.effectCondition === "poisoned") return "veneno";
  if (option.damageType === "Mágico") return "magico";
  // Golpe em área com arma (Giro, Rajada) continua com a cara da arma.
  if (option.reach === "area" && !option.traits) return "explosao";
  if (option.traits?.includes("lamina")) return "corte";
  if (option.effectCondition === "bleeding") return "corte";
  return option.range > 2 ? "tiro" : "contusao";
}

const isCell = (v: unknown): v is Cell =>
  !!v && typeof v === "object" && Number.isFinite((v as Cell).x) && Number.isFinite((v as Cell).y);

/** Confere o que chegou pela rede antes de desenhar. */
export function readFx(raw: unknown): AttackFx | null {
  const e = raw as Partial<AttackFx> | null;
  if (!e || typeof e.kind !== "string" || !isCell(e.to)) return null;
  if (!["hit", "crit", "miss", "dodge", "area"].includes(e.outcome ?? "")) return null;
  return {
    kind: e.kind,
    from: isCell(e.from) ? e.from : null,
    to: e.to,
    outcome: e.outcome!,
    damage: Number.isFinite(e.damage) ? Number(e.damage) : 0,
    ...(e.scene === true ? { scene: true } : {}),
  };
}

const listeners = new Set<(fx: AttackFx) => void>();
export function onAttackFx(listener: (fx: AttackFx) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function playAttackFx(fx: AttackFx) {
  for (const l of listeners) l(fx);
}
