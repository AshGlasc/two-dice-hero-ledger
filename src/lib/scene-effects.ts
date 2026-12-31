import { changeHp, gridDistance, type TileImages } from "@/lib/combat";

// ---------- Tempo da cena ----------

/** Fica junto da luz, nas imagens da casa: é salvo e carregado com o cenário. */
export const WEATHER_KEY = "@tempo";
export const SCENE_WEATHERS = [
  { key: "limpo", name: "Limpo", sound: "none" },
  { key: "chuva", name: "Chuva", sound: "rain" },
  { key: "tempestade", name: "Tempestade", sound: "rain" },
  { key: "neblina", name: "Neblina", sound: "wind" },
] as const;
export type Weather = (typeof SCENE_WEATHERS)[number]["key"];

export const weatherOf = (images: TileImages) =>
  SCENE_WEATHERS.find((w) => w.key === images[WEATHER_KEY]) ?? SCENE_WEATHERS[0];

// ---------- Acontecimentos do mestre ----------

export type SceneEvent =
  { kind: "explosao"; dice: number } | { kind: "ruido" } | { kind: "infectado"; monsterId: string };

/** Dados de dano da explosão; 0 é só o efeito. */
export const BLAST_DICE = [0, 1, 2, 3, 4];
export const blastName = (dice: number) => (dice === 0 ? "Sem dano" : `${dice}d6 de dano`);

type Caught = {
  id: string;
  pos_x: number | null;
  pos_y: number | null;
  hp_current: number;
  hp_max: number;
  temporary_shield: number;
};

/** Quem está a até 1 casa da explosão, e o que sobra de cada um. Casca viva segura tudo; escudo, uma parte. */
export function blastHits<T extends Caught>(
  combatants: T[],
  cell: { x: number; y: number },
  damage: number,
  shelled: (x: T) => boolean = () => false,
) {
  if (damage <= 0) return [];
  return combatants
    .filter(
      (x) =>
        x.hp_current > 0 &&
        x.pos_x !== null &&
        x.pos_y !== null &&
        gridDistance(x.pos_x, x.pos_y, cell.x, cell.y) <= 1,
    )
    .map((x) => {
      if (shelled(x)) return { target: x, damage: 0, patch: { shell_used: true } };
      const absorbed = Math.min(x.temporary_shield, damage);
      return {
        target: x,
        damage: damage - absorbed,
        patch: {
          hp_current: changeHp(x.hp_current, absorbed - damage, x.hp_max),
          temporary_shield: x.temporary_shield - absorbed,
        },
      };
    });
}
