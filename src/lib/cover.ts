import { cellKey, gridDistance, isShot, type AttackOption, type Terrain } from "@/lib/combat";

/** Quanto a cobertura soma na defesa contra ataque à distância. */
export const COVER_BONUS = 2;

/** Explosão passa por cima do móvel, e Vontade não olha para o corpo: só o tiro direto conta. */
export const coverCounts = (option: AttackOption, distance: number | null) =>
  option.reach !== "area" && option.resistanceType !== "Vontade" && isShot(option, distance);

type Cell = { x: number; y: number };

/**
 * Cobertura automática: quem está atrás de (ou junto de) um móvel, cerca ou quina de parede, do
 * lado de onde vem o tiro. Corpo a corpo não conta.
 */
export function coverBonus(terrain: Terrain, from: Cell, to: Cell): number {
  const distance = gridDistance(from.x, from.y, to.x, to.y);
  if (distance <= 1) return 0;
  if (terrain[cellKey(to.x, to.y)] === "cover") return COVER_BONUS;
  // Metade arredonda para longe dos dois lados: o mesmo móvel protege igual de tiros espelhados.
  const toward = (d: number) => Math.sign(d) * Math.round(Math.abs(d) / distance);
  // A casa colada no alvo, no caminho de volta até quem ataca.
  const step = {
    x: to.x + toward(from.x - to.x),
    y: to.y + toward(from.y - to.y),
  };
  const between = terrain[cellKey(step.x, step.y)];
  return between === "cover" || between === "wall" ? COVER_BONUS : 0;
}
