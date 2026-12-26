/** "1d6+2" -> 1 dado de 6 lados + 2. Texto inválido vira 1d6. */
export function parseDamage(text: string | null | undefined) {
  const m = (text ?? "").replace(/\s/g, "").match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  if (!m) {
    const flat = Number(text);
    if (text && Number.isFinite(flat) && flat > 0) return { count: 0, sides: 6, bonus: flat };
    return { count: 1, sides: 6, bonus: 0 };
  }
  return {
    count: m[1] ? Number(m[1]) : 1,
    sides: Math.max(2, Number(m[2])),
    bonus: m[3] ? Number(m[3]) : 0,
  };
}

/** O caminho de volta: { 1, 6, 2 } -> "1d6+2". */
export function damageText(d: { count: number; sides: number; bonus: number }) {
  if (d.count === 0) return String(d.bonus);
  const bonus = d.bonus === 0 ? "" : d.bonus > 0 ? `+${d.bonus}` : String(d.bonus);
  return `${d.count}d${d.sides}${bonus}`;
}
