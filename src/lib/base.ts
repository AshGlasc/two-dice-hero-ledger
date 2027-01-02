/** Regras da base do grupo e do limite da mochila. Sem banco: tudo aqui é testável. */

import { modEffects } from "@/lib/weapon-mods";
import { weaponKind, weaponTraits } from "@/lib/weapon-traits";

export const SCRAP_NAME = "Sucata";
/** Espaços da despensa. */
export const PANTRY_SPACES = 40;

export type StashEntry = {
  uid: string;
  kind: "item" | "weapon";
  name: string;
  quantity: number;
  /** A linha da mochila ou a arma, sem dono nem quantidade. */
  data: Record<string, unknown>;
};
export type LogLine = { id: string; at: string; who: string; text: string };
export type Base = {
  money: number;
  stash: StashEntry[];
  /** Quem já tratou ferimento desde o último descanso. */
  healed: string[];
  log: LogLine[];
};

const isRow = (raw: unknown): raw is Record<string, unknown> =>
  !!raw && typeof raw === "object" && !Array.isArray(raw);
const whole = (raw: unknown, fallback: number) =>
  typeof raw === "number" && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : fallback;

export function parseBase(row: {
  money?: unknown;
  stash?: unknown;
  healed?: unknown;
  log?: unknown;
}): Base {
  return {
    money: whole(row.money, 0),
    stash: (Array.isArray(row.stash) ? row.stash : []).filter(isRow) as unknown as StashEntry[],
    healed: (Array.isArray(row.healed) ? row.healed : []).filter(
      (id): id is string => typeof id === "string",
    ),
    log: (Array.isArray(row.log) ? row.log : []).filter(isRow) as unknown as LogLine[],
  };
}

// ---------- Espaços ----------

export const INVENTORY_DEFAULT = 10;

export const itemKey = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

/** Itens iguais (mesmo nome) dividem um espaço; cada arma ocupa um. */
export const spacesUsed = (items: { name: string }[], weapons: number) =>
  new Set(items.map((x) => itemKey(x.name))).size + weapons;

/** `null` = banco sem a migração: não há limite. */
export const capacityOf = (c: object): number | null => {
  const size = (c as { inventory_size?: unknown }).inventory_size;
  return typeof size === "number" ? size : null;
};

/** Arma que está com o personagem: ataque especial e arma no chão não ocupam espaço. */
export function isCarried(w: { weapon_type?: string; notes?: string; hand_slot?: string }) {
  if (w.hand_slot === "ground" || w.weapon_type === "custom_attack") return false;
  return !w.notes?.includes('"is_custom_attack":true');
}

export type Incoming = { name: string; weapon?: boolean };

/** Cabe? Item repetido não pede espaço novo, mesmo em quem já passou do limite. */
export function fits(
  items: { name: string }[],
  weapons: number,
  incoming: Incoming,
  capacity: number | null,
) {
  if (capacity === null) return true;
  if (!incoming.weapon && items.some((x) => itemKey(x.name) === itemKey(incoming.name)))
    return true;
  return spacesUsed(items, weapons) < capacity;
}

// ---------- Despensa ----------

export const pantryUsed = (stash: StashEntry[]) =>
  spacesUsed(
    stash.filter((e) => e.kind === "item"),
    stash.filter((e) => e.kind === "weapon").length,
  );

/** O banco devolve as chaves do jsonb em outra ordem: compara ordenado. */
export function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (isRow(value))
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(value[k])}`)
      .join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

/** Junta com a linha igual. `null` = não há espaço. */
export function addToStash(
  stash: StashEntry[],
  entry: StashEntry,
  capacity: number,
): StashEntry[] | null {
  const same =
    entry.kind === "item"
      ? stash.find((e) =>
          isScrap(entry) ? isScrap(e) : e.kind === "item" && stable(e.data) === stable(entry.data),
        )
      : undefined;
  const next = same
    ? stash.map((e) => (e === same ? { ...e, quantity: e.quantity + entry.quantity } : e))
    : [...stash, entry];
  const used = pantryUsed(next);
  return used > capacity && used > pantryUsed(stash) ? null : next;
}

/** `null` = outra tela já levou. */
export function removeFromStash(stash: StashEntry[], uid: string, quantity: number) {
  const entry = stash.find((e) => e.uid === uid);
  if (!entry || quantity < 1 || entry.quantity < quantity) return null;
  return entry.quantity === quantity
    ? stash.filter((e) => e !== entry)
    : stash.map((e) => (e === entry ? { ...e, quantity: e.quantity - quantity } : e));
}

/** Sucata é uma pilha só, venha de onde vier. */
export const isScrapName = (name: string) => itemKey(name) === itemKey(SCRAP_NAME);
const isScrap = (e: StashEntry) => e.kind === "item" && isScrapName(e.name);

export const scrapCount = (stash: StashEntry[]) =>
  stash.filter(isScrap).reduce((sum, e) => sum + e.quantity, 0);

// ---------- Armas ----------

/** O que a base faz por uma arma gasta: conserta a de perto, fabrica munição para a de fogo. */
export function workshopJob(
  weapon: Parameters<typeof weaponTraits>[0] &
    Parameters<typeof modEffects>[0] & { uses_current: number },
): "consertar" | "municao" | null {
  const { usesMax } = modEffects(weapon);
  if (usesMax <= 0 || weapon.uses_current >= usesMax) return null;
  const kind = weaponKind(weaponTraits(weapon));
  if (kind === "corpo") return "consertar";
  return kind === "fogo" ? "municao" : null;
}

// ---------- Descanso ----------

const STATES = ["satisfeito", "amarelo", "vermelho"] as const;

/** Um degrau a mais de fome ou sede; "vermelho" é o fundo. */
export const worsen = (state: string | null | undefined) =>
  STATES[Math.min(2, Math.max(0, STATES.indexOf(state as (typeof STATES)[number])) + 1)]!;

// ---------- Registro ----------

const LOG_SIZE = 60;

export const withLog = (base: Base, who: string, text: string): Base => ({
  ...base,
  log: [{ id: crypto.randomUUID(), at: new Date().toISOString(), who, text }, ...base.log].slice(
    0,
    LOG_SIZE,
  ),
});

// ---------- Casas da base no mapa ----------

/** Fica junto das imagens da casa, como o tempo: é salvo e carregado com o cenário. */
export const BASE_KEY = "@base";

export const baseCells = (images: Record<string, string>) =>
  new Set((images[BASE_KEY] ?? "").split(";").filter(Boolean));

export function markBase(images: Record<string, string>, cell: string, on: boolean) {
  const cells = baseCells(images);
  if (on) cells.add(cell);
  else cells.delete(cell);
  // Chave vazia fica: "desfazer" e o gravador de mapa comparam o que mudou.
  images[BASE_KEY] = [...cells].join(";");
}
