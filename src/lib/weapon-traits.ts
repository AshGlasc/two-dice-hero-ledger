/** Características das armas. Ficam na coluna `traits` de `weapons` e de `catalog_items`. */

/** Toda arma tem um tipo: é ele que decide quais golpes ela aceita. */
export const WEAPON_KINDS = [
  { key: "corpo", label: "Corpo a corpo" },
  { key: "fogo", label: "Arma de fogo" },
  { key: "distancia", label: "Outra à distância (arremesso, arco, dardo)" },
] as const;
export type WeaponKind = (typeof WEAPON_KINDS)[number]["key"];

export const WEAPON_EXTRAS = [
  { key: "lamina", label: "Lâmina", text: "aceita o golpe Corte Profundo" },
  { key: "automatica", label: "Automática", text: "aceita o golpe Rajada" },
  { key: "critico", label: "Crítico 11+", text: "11 ou 12 nos dados já é crítico" },
  { key: "corte_facil", label: "Corte Profundo −1 energia", text: "o golpe sai mais barato" },
  { key: "rasteira_facil", label: "Rasteira −1 energia", text: "o golpe sai mais barato" },
  { key: "atordoa", label: "Atordoa", text: "quem é atingido fica Atordoado por até 2 rodadas" },
  { key: "silenciosa", label: "Silenciosa", text: "não faz barulho; o mestre decide quem percebe" },
] as const;
export type WeaponExtra = (typeof WEAPON_EXTRAS)[number]["key"];
export type WeaponTrait = WeaponKind | WeaponExtra;

const KIND_KEYS: string[] = WEAPON_KINDS.map((k) => k.key);
const ALL_KEYS: string[] = [...KIND_KEYS, ...WEAPON_EXTRAS.map((t) => t.key)];

const BLADE =
  /faca|facao|lamina|\bkeris\b|\bkris\b|golok|parang|karambit|celurit|espada|katana|machado|navalha|punhal|adaga|foice/;
const NOT_GUN =
  /molotov|granada|bomba|dinamite|\barco\b|\bbesta\b|flecha|dardo|zarabatana|taser|arremesso|estilingue|pedra|lanca/;
const AUTOMATIC = /metralhadora|\buzi\b|\bak\b|\bak-?47\b|fuzil de assalto/;

export const isKind = (t: WeaponTrait) => KIND_KEYS.includes(t);

type WeaponLike = {
  name: string;
  range?: number | null;
  traits?: string[] | null;
};

export const weaponKind = (traits: WeaponTrait[]): WeaponKind =>
  WEAPON_KINDS.find((k) => traits.includes(k.key))?.key ?? "corpo";

/** Características da arma. Arma antiga, sem nada marcado, é deduzida pelo nome e pelo alcance. */
export function weaponTraits(w: WeaponLike): WeaponTrait[] {
  const name = w.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const range = w.range ?? 1;
  const guessedKind: WeaponKind =
    range <= 1
      ? "corpo"
      : BLADE.test(name) || NOT_GUN.test(name)
        ? range <= 2 && /lanca/.test(name) && !/lanca-/.test(name)
          ? "corpo"
          : "distancia"
        : "fogo";
  const marked = (w.traits ?? []).filter((t): t is WeaponTrait => ALL_KEYS.includes(t));
  if (marked.length > 0) {
    const all = marked.some(isKind) ? marked : [guessedKind, ...marked];
    return all.filter((t) => isKind(t) || allowedFor(weaponKind(all), t));
  }
  const traits: WeaponTrait[] = [guessedKind];
  if (guessedKind === "corpo" && BLADE.test(name)) traits.push("lamina");
  if (guessedKind === "fogo" && AUTOMATIC.test(name)) traits.push("automatica");
  return traits;
}

/** Características que só fazem sentido num tipo de arma. */
const allowedFor = (kind: WeaponTrait, t: WeaponTrait) =>
  t === "automatica"
    ? kind === "fogo"
    : t === "lamina" || t === "corte_facil"
      ? kind !== "fogo"
      : t === "rasteira_facil"
        ? kind === "corpo"
        : true;

/** Liga ou desliga uma característica; trocar o tipo tira o anterior e o que não combina. */
export function toggleTrait(traits: WeaponTrait[], key: WeaponTrait): WeaponTrait[] {
  if (isKind(key))
    return [key, ...traits.filter((t) => !KIND_KEYS.includes(t) && allowedFor(key, t))];
  return traits.includes(key) ? traits.filter((t) => t !== key) : [...traits, key];
}

/** A característica combina com o tipo atual da arma? */
export const fitsKind = (traits: WeaponTrait[], key: WeaponTrait) =>
  allowedFor(weaponKind(traits), key);
