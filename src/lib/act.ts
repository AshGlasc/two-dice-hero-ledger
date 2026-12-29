import type { AttackOption } from "@/lib/combat";
import { fungalEffectOf } from "@/lib/infection";
import { survivalEffectOf } from "@/lib/survival";

const isEmpty = (o: AttackOption) => (o.usesMax ?? 0) > 0 && (o.usesCurrent ?? 0) <= 0;

/**
 * Ataque que já vem escolhido na tela Agir: a primeira arma carregada que alcança alguém;
 * senão, qualquer ataque que alcance; senão, a primeira arma carregada.
 */
export function defaultAttack(
  options: AttackOption[],
  targets: { distance: number | null }[],
): AttackOption | undefined {
  const ready = options.filter((o) => !isEmpty(o));
  const reaches = (o: AttackOption) =>
    targets.some((t) => t.distance === null || t.distance <= o.range);
  const weapons = ready.filter((o) => o.kind === "weapon");
  return weapons.find(reaches) ?? ready.find(reaches) ?? weapons[0] ?? ready[0] ?? options[0];
}

type Usable = {
  name: string;
  quantity: number;
  category?: string | null;
  survival_tag?: string | null;
  heal_hp?: number | null;
  restore_energy?: number | null;
  temp_shield?: number | null;
};

/** PV e escudo só existem para quem está na cena; fora dela o item seria gasto à toa. */
export const onlyHelpsInScene = (item: Usable) =>
  ((item.heal_hp ?? 0) > 0 || (item.temp_shield ?? 0) > 0) &&
  !survivalEffectOf(item) &&
  !fungalEffectOf(item) &&
  (item.restore_energy ?? 0) <= 0;

/** Itens que se gastam ao usar, mesmo que o efeito seja só história (um cigarro). */
export const isUsable = (item: Usable) =>
  item.quantity > 0 &&
  (item.category === "consumable" ||
    (item.heal_hp ?? 0) > 0 ||
    (item.restore_energy ?? 0) > 0 ||
    (item.temp_shield ?? 0) > 0 ||
    fungalEffectOf(item) !== null ||
    survivalEffectOf(item) !== null);

/** O que o item faz, em poucas palavras. */
export function usableText(item: Usable): string {
  const effect = survivalEffectOf(item);
  const fungal = fungalEffectOf(item);
  const text = [
    (item.heal_hp ?? 0) > 0 ? `+${item.heal_hp} PV e trata um ferimento` : "",
    (item.restore_energy ?? 0) > 0 ? `+${item.restore_energy} energia` : "",
    (item.temp_shield ?? 0) > 0 ? `+${item.temp_shield} de escudo` : "",
    effect === "Ração" ? "Mata a fome" : effect === "Hidratação" ? "Mata a sede" : "",
    fungal === "Antifúngico" ? "Cura a infecção" : fungal ? "Instala o fungo comum" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return text || "Só pela história";
}
