import type { AttackOption } from "@/lib/combat";
import { parseDamage } from "@/lib/damage";
import type { CatalogItemRow } from "@/lib/give-item";
import type { ChestEntry } from "@/lib/passives";
import { weaponTraits } from "@/lib/weapon-traits";

/**
 * As armas que um monstro carrega viram ataques dele. Como estão nos pertences, somem do menu
 * quando ele entrega ou solta a arma, e caem na bolsa quando ele cai.
 */
export function monsterWeaponOptions(
  loot: ChestEntry[],
  catalog: CatalogItemRow[],
  attackBonus: number,
): AttackOption[] {
  return loot.flatMap((entry) => {
    const item = catalog.find((x) => x.id === entry.catalog_item_id && x.category === "weapon");
    if (!item) return [];
    const traits = weaponTraits({
      name: item.name,
      range: item.range ?? 1,
      traits: item.traits ?? [],
    });
    return [
      {
        id: `loot-${entry.uid}`,
        name: item.name,
        kind: "weapon" as const,
        hitBonus: attackBonus,
        hitDice: 2,
        range: Math.max(1, item.range ?? 1),
        damage: parseDamage(item.damage),
        imageUrl: item.image_url,
        traits,
        twoHands: item.hand_slot === "two_hands",
        note: "arma que carrega",
        ...(traits.includes("critico") ? { critFrom: 11 } : {}),
        ...(traits.includes("atordoa")
          ? { effectCondition: "stunned" as const, durationRounds: 2 }
          : {}),
      },
    ];
  });
}
