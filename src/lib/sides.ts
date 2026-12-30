/** Lados da história. Precisa da migração 0040: sem a coluna, nada disto aparece. */
export const SIDES = [
  { key: "sov", name: "Soviético", text: "text-red-400", bar: "bg-red-500" },
  { key: "ianque", name: "Ianque", text: "text-blue-400", bar: "bg-blue-500" },
  { key: "neutro", name: "Neutro", text: "text-zinc-300", bar: "bg-zinc-400" },
] as const;

export type SideKey = (typeof SIDES)[number]["key"];
export type SideCount = Record<SideKey, number>;

/** Quanto a simpatia pesa em Convencer. */
export const REGARD_BONUS = 2;

export const asSide = (raw: unknown): SideKey | "" => SIDES.find((s) => s.key === raw)?.key ?? "";
export const sideInfo = (raw: unknown) => SIDES.find((s) => s.key === raw) ?? null;

/** O lado que a mesa pode ver: só o que o mestre deixou aparente (coluna da migração 0041). */
export const openSide = (
  npc: { side?: unknown; side_open?: unknown } | null | undefined,
): SideKey | "" => (npc?.side_open === true ? asSide(npc.side) : "");

export const hasSides = (row: object | null | undefined) => !!row && "sides" in row;

export function sidesOf(row: { sides?: unknown } | null | undefined): SideCount {
  const raw = (row?.sides ?? {}) as Record<string, unknown>;
  const count = (key: SideKey) => {
    const n = Math.floor(Number(raw[key]));
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  return { sov: count("sov"), ianque: count("ianque"), neutro: count("neutro") };
}

/** O grupo é a soma de todos. */
export const groupSides = (rows: { sides?: unknown }[]): SideCount =>
  rows.map(sidesOf).reduce(
    (sum, s) => ({
      sov: sum.sov + s.sov,
      ianque: sum.ianque + s.ianque,
      neutro: sum.neutro + s.neutro,
    }),
    { sov: 0, ianque: 0, neutro: 0 },
  );

/** Lado com mais escolhas. Empate ou nenhuma escolha: sem lado. */
export function leadingSide(count: SideCount): SideKey | "" {
  const top = Math.max(...Object.values(count));
  const first = SIDES.filter((s) => count[s.key] === top);
  return top > 0 && first.length === 1 ? first[0]!.key : "";
}

export const sideText = (count: SideCount) =>
  sideInfo(leadingSide(count))?.name ??
  (Object.values(count).some((n) => n > 0) ? "Dividido" : "Sem lado");

/** 1 = gosta, -1 = não gosta, 0 = indiferente. Só soviético e ianque se detestam. */
export function regard(npc: unknown, other: SideKey | ""): 1 | 0 | -1 {
  const mine = asSide(npc);
  if (!mine || !other) return 0;
  if (mine === other) return 1;
  return mine === "neutro" || other === "neutro" ? 0 : -1;
}

/** Como o NPC recebe quem fala: vale o lado do personagem; sem lado próprio ou dividido, o do grupo. */
export function regardFor(
  npc: unknown,
  speaker: { sides?: unknown } | null | undefined,
  group: { sides?: unknown }[],
) {
  const own = leadingSide(sidesOf(speaker));
  return {
    feels: regard(npc, own || leadingSide(groupSides(group))),
    whose: own ? "de quem fala" : "do grupo",
  };
}
