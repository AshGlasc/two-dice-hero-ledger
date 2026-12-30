import type { TablesInsert } from "@/integrations/supabase/types";
import type { CatalogItemRow } from "@/lib/give-item";
import { fungalEffectOf } from "@/lib/infection";
import { survivalEffectOf } from "@/lib/survival";
import { modByKey } from "@/lib/weapon-mods";

export const FUNGAL_SUFFIX = " de Micélio";
/** O fungo comum às vezes traz o outro junto. */
export const FUNGAL_TAINT = 10;

/** Antes da migração 0047 não há onde marcar um item como fúngico. */
export const hasFungalItems = (item: object) => "fungal" in item;

/** Vale para a linha do catálogo e para a da mochila. */
type Common = Pick<
  CatalogItemRow,
  | "name"
  | "category"
  | "survival_tag"
  | "heal_hp"
  | "restore_energy"
  | "temp_shield"
  | "armor_reduction"
  | "skill_bonuses"
  | "mod_key"
  | "fungal"
>;

const bonusesOf = (item: Common) =>
  Object.entries((item.skill_bonuses ?? {}) as Record<string, number>);

/** O item faz algo além de contar história? */
const hasNumbers = (item: Common) =>
  !!survivalEffectOf(item) ||
  [item.heal_hp, item.restore_energy, item.temp_shield, item.armor_reduction].some(
    (v) => (v ?? 0) > 0,
  ) ||
  bonusesOf(item).some(([, v]) => v > 0);

/** Só itens comuns têm versão fúngica: cenário, peças, remédio e o que já é vivo ficam de fora. */
export const canTurnFungal = (item: Common) =>
  hasFungalItems(item) &&
  !item.fungal &&
  item.category !== "scenery" &&
  !modByKey(item.mod_key) &&
  !fungalEffectOf(item) &&
  // Consumível só de história não teria o que melhorar: sobraria o risco.
  (item.category !== "consumable" || hasNumbers(item));

const plus = (value: number | null, by: number) => ((value ?? 0) > 0 ? value! + by : (value ?? 0));

/** Os números da versão viva. */
export function improved(item: Common) {
  const bonuses = Object.fromEntries(bonusesOf(item).map(([key, v]) => [key, v > 0 ? v + 1 : v]));
  // A etiqueta também marca luz, cura e ferramenta: só comida e água dão energia.
  const food = !!survivalEffectOf(item);
  return {
    heal_hp: plus(item.heal_hp, 2),
    restore_energy: food ? (item.restore_energy ?? 0) + 2 : plus(item.restore_energy, 2),
    temp_shield: plus(item.temp_shield, 1),
    armor_reduction: plus(item.armor_reduction, 1),
    // Objeto sem número nenhum ganha um: a versão viva sempre serve para algo.
    skill_bonuses: hasNumbers(item) ? bonuses : { percepcao: 1 },
  };
}

/** Cópia mais forte do item, para o catálogo. Arma sai com o Micélio Faminto já instalado. */
export function fungalVersion(item: CatalogItemRow): TablesInsert<"catalog_items"> {
  const { id: _id, created_at: _createdAt, ...base } = item;
  const common = {
    ...base,
    name: `${item.name}${FUNGAL_SUFFIX}`,
    description:
      `${item.description} Fios brancos correm por dentro e reagem ao calor da mão.`.trim(),
    fungal: true,
  };
  if (item.category === "weapon") return { ...common, mod_key: "micelio" };

  return {
    ...common,
    ...improved(item),
    ...(item.category === "consumable"
      ? { taint_chance: Math.max(item.taint_chance ?? 0, FUNGAL_TAINT) }
      : {}),
  };
}
