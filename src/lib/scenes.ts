import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Json, TablesInsert } from "@/integrations/supabase/types";
import { canMoveTo, cellKey, uniqueName, type Terrain } from "@/lib/combat";
import type { Dilemma } from "@/lib/dilemmas";
import { BAG_ICON } from "@/lib/loot";
import type { SceneCardData } from "@/lib/scene-card";
import { withTraits } from "@/lib/monster-nature";
import type { BattleMap, Combatant, MapLayout, Monster } from "@/lib/rpg-queries";

// Cenas do mestre: um mapa guardado (`map_layouts`) com o resto da cena na coluna `scene` (migração 0043).

export type SceneNpc = { monster_id: string; name: string; x: number | null; y: number | null };
export type SceneDilemma = Pick<
  Dilemma,
  "id" | "situation" | "character_id" | "options" | "outcomes"
>;
export type Scene = {
  read: string;
  notes: string;
  headline: string;
  news: string;
  /** Mensagem que chega na Linha de todos quando a cena é montada. */
  phone_from: string;
  phone_text: string;
  npcs: SceneNpc[];
  dilemmas: SceneDilemma[];
  tile_notes: Data;
};

export const EMPTY_SCENE: Scene = {
  read: "",
  notes: "",
  headline: "",
  news: "",
  phone_from: "",
  phone_text: "",
  npcs: [],
  dilemmas: [],
  tile_notes: {},
};

export type Data = NonNullable<Json>;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Row = Record<string, unknown>;
const isRow = (raw: unknown): raw is Row => !!raw && typeof raw === "object" && !Array.isArray(raw);
const text = (raw: unknown) => (typeof raw === "string" ? raw : "");
const cell = (raw: unknown) => (Number.isInteger(raw) ? (raw as number) : null);
const list = (raw: unknown) => (Array.isArray(raw) ? raw.filter(isRow) : []);

export function parseScene(raw: unknown): Scene {
  const s = isRow(raw) ? raw : {};
  return {
    read: text(s["read"]),
    notes: text(s["notes"]),
    headline: text(s["headline"]),
    news: text(s["news"]),
    phone_from: text(s["phone_from"]),
    phone_text: text(s["phone_text"]),
    npcs: list(s["npcs"]).flatMap((n) =>
      text(n["monster_id"])
        ? [
            {
              monster_id: text(n["monster_id"]),
              name: text(n["name"]),
              x: cell(n["x"]),
              y: cell(n["y"]),
            },
          ]
        : [],
    ),
    dilemmas: list(s["dilemmas"]).flatMap((d) =>
      text(d["situation"])
        ? [
            {
              id: text(d["id"]),
              situation: text(d["situation"]),
              character_id: text(d["character_id"]) || null,
              options: (d["options"] ?? []) as Data,
              outcomes: (d["outcomes"] ?? {}) as Data,
            },
          ]
        : [],
    ),
    tile_notes: (isRow(s["tile_notes"]) ? s["tile_notes"] : {}) as Data,
  };
}

/** NPC que sai de cena na troca: o do mestre. Companheiro e aliado emprestado ficam com o jogador. */
export const leavesScene = (c: Pick<Combatant, "kind" | "controller_id">) =>
  c.kind === "monster" && !c.controller_id;

/** NPCs que estão no mapa agora, com as casas deles. */
export const npcsOnMap = (combatants: Combatant[]): SceneNpc[] =>
  combatants
    .filter((c) => leavesScene(c) && c.monster_id && c.hp_current !== 0)
    .map((c) => ({ monster_id: c.monster_id!, name: c.name, x: c.pos_x, y: c.pos_y }));

type Grid = { cols: number; rows: number; terrain: Terrain };

/** Casa livre mais perto de um ponto; sem ponto, do centro. null = mapa lotado. */
export function freeCell(
  grid: Grid,
  occupied: Set<string>,
  from?: { x: number | null; y: number | null },
) {
  const x0 = from?.x ?? Math.floor(grid.cols / 2);
  const y0 = from?.y ?? Math.floor(grid.rows / 2);
  let best: { x: number; y: number } | null = null;
  let distance = Infinity;
  for (let y = 0; y < grid.rows; y++)
    for (let x = 0; x < grid.cols; x++) {
      const d = Math.hypot(x - x0, y - y0);
      if (d < distance && canMoveTo(x, y, grid.cols, grid.rows, grid.terrain, occupied)) {
        best = { x, y };
        distance = d;
      }
    }
  return best;
}

/** Quem entra e quem precisa mudar de casa quando a cena é montada. */
export function planScene(
  grid: Grid,
  scene: Pick<Scene, "npcs">,
  staying: Pick<Combatant, "id" | "name" | "pos_x" | "pos_y">[],
  monsters: Monster[],
  blocked: string[],
) {
  const occupied = new Set(blocked);
  const names = staying.map((c) => c.name);
  const enter: TablesInsert<"combatants">[] = [];
  const missing: string[] = [];
  const known = scene.npcs.flatMap((npc) => {
    const sheet = monsters.find((m) => m.id === npc.monster_id);
    if (!sheet) missing.push(npc.name || "NPC sem nome");
    return sheet ? [{ npc, sheet: withTraits(sheet) }] : [];
  });
  // Primeiro quem tem casa marcada; quem não tem procura lugar no que sobrar.
  const marked = known.filter((k) => k.npc.x !== null && k.npc.y !== null);
  for (const { npc, sheet } of [...marked, ...known.filter((k) => !marked.includes(k))]) {
    const spot = freeCell(grid, occupied, npc);
    if (spot) occupied.add(cellKey(spot.x, spot.y));
    const name = uniqueName(sheet.name, names);
    names.push(name);
    enter.push({
      kind: "monster",
      monster_id: sheet.id,
      name,
      hp_current: sheet.hp_max,
      hp_max: sheet.hp_max,
      defense: sheet.defense,
      attack_bonus: sheet.attack_bonus,
      initiative_bonus: sheet.initiative_bonus,
      pos_x: spot?.x ?? null,
      pos_y: spot?.y ?? null,
    });
  }
  const move: { id: string; pos_x: number | null; pos_y: number | null }[] = [];
  for (const c of staying) {
    if (c.pos_x === null || c.pos_y === null) continue;
    const spot = freeCell(grid, occupied, { x: c.pos_x, y: c.pos_y });
    if (spot) occupied.add(cellKey(spot.x, spot.y));
    if (spot?.x !== c.pos_x || spot?.y !== c.pos_y)
      move.push({ id: c.id, pos_x: spot?.x ?? null, pos_y: spot?.y ?? null });
  }
  return { enter, move, missing };
}

/** Cenas guardadas; null enquanto a coluna da migração 0043 não existe. */
export const scenesQuery = queryOptions({
  queryKey: ["map_layouts", "scenes"],
  queryFn: async (): Promise<MapLayout[] | null> => {
    const { data, error } = await supabase
      .from("map_layouts")
      .select("*")
      .not("scene", "is", null)
      .order("created_at", { ascending: true });
    if (error?.code === "42703") return null;
    if (error) throw error;
    return data;
  },
});

const failed = (what: string, error: { message: string } | null) => {
  if (!error) return;
  console.error(error);
  throw new Error(`${what}.`);
};

/** Itens da cena. Arma derrubada fica de fora: ela é da ficha de alguém. */
export const bareItems = (raw: unknown) =>
  list(raw)
    .filter((item) => !item["weapon_id"])
    .map(
      ({ id: _id, created_at: _created, ...rest }) => rest,
    ) as TablesInsert<"battle_map_items">[];

export type MapPart = Pick<
  BattleMap,
  "cols" | "rows" | "background_url" | "terrain" | "tile_images" | "fog" | "clue_points"
>;
export type Table = MapPart & { items: Data; tile_notes: Data; npcs: SceneNpc[] };

/** A mesa como está agora, lida na hora: desenho, névoa, pistas, itens, post-its e NPCs. */
export async function captureTable(): Promise<Table> {
  const [map, items, combatants] = await Promise.all([
    supabase.from("battle_map").select("*").eq("id", 1).maybeSingle(),
    supabase.from("battle_map_items").select("*"),
    supabase.from("combatants").select("*"),
  ]);
  for (const read of [map, items, combatants]) failed("Não foi possível ler a mesa", read.error);
  const m = map.data;
  if (!m) throw new Error("Ainda não há mapa no Combate.");
  return {
    cols: m.cols,
    rows: m.rows,
    background_url: m.background_url,
    terrain: m.terrain,
    tile_images: m.tile_images,
    fog: m.fog,
    clue_points: m.clue_points ?? {},
    items: bareItems(items.data) as unknown as Data,
    tile_notes: m.gm_tile_notes ?? {},
    npcs: npcsOnMap(combatants.data!),
  };
}

/** Guarda a cena. Com `id`, atualiza; cena apagada em outra tela vira erro, nunca silêncio. */
export async function saveScene(
  id: string | null,
  name: string,
  scene: Scene,
  table?: Omit<Table, "tile_notes" | "npcs"> | null,
) {
  const row = { ...table, name, scene: scene as unknown as Data };
  const { data, error } = id
    ? await supabase.from("map_layouts").update(row).eq("id", id).select("id")
    : await supabase.from("map_layouts").insert(row).select("id");
  failed("A cena não foi guardada", error);
  if (!data?.length) throw new Error("Essa cena foi apagada em outra tela. Nada foi guardado.");
}

/** Avisa os jogadores do lugar novo. Nunca falha: sem a coluna da migração 0050, nada aparece. */
export async function announceScene(name: string, text: string, background: string | null) {
  const card: SceneCardData = {
    id: crypto.randomUUID(),
    name,
    text,
    image: background ? "map" : "",
  };
  try {
    const { error } = await supabase.from("app_settings").update({ scene_card: card }).eq("id", 1);
    if (error) console.warn("O cartão de cena não foi enviado.", error);
  } catch (error) {
    console.warn("O cartão de cena não foi enviado.", error);
  }
}

/**
 * Entrega a mensagem da cena a todos, pelo contato com o nome do remetente. Montar de novo não repete
 * a mensagem se ela ainda é a última desse contato para a mesa. Nunca lança: a cena já entrou.
 */
export async function sendScenePhone(scene: Pick<Scene, "phone_from" | "phone_text">) {
  const from = scene.phone_from.trim();
  const body = scene.phone_text.trim();
  if (!from || !body) return "none";
  try {
    const found = await supabase
      .from("phone_contacts")
      .select("id")
      .eq("name", from)
      .is("target_character_id", null)
      .limit(1);
    if (found.error) throw found.error;
    let contact = found.data[0]?.id;
    if (!contact) {
      const made = await supabase
        .from("phone_contacts")
        .insert({ name: from })
        .select("id")
        .single();
      if (made.error) throw made.error;
      contact = made.data.id;
    }
    const last = await supabase
      .from("messages")
      .select("body")
      .eq("contact_id", contact)
      .is("from_character_id", null)
      .is("to_character_id", null)
      .order("created_at", { ascending: false })
      .limit(1);
    if (last.error) throw last.error;
    if (last.data[0]?.body === body) return "repeated";
    const { error } = await supabase.from("messages").insert({
      from_character_id: null,
      from_name: from,
      to_character_id: null,
      contact_id: contact,
      kind: "text",
      body,
    });
    if (error) throw error;
    return "sent";
  } catch (error) {
    console.warn("A mensagem da cena não foi enviada.", error);
    return "failed";
  }
}

/** Monta a cena no banco de uma vez só: ou troca tudo, ou nada muda na mesa. */
export async function mountScene(layout: MapLayout) {
  const scene = parseScene(layout.scene);
  const [combatants, monsters, floor, owners] = await Promise.all([
    supabase.from("combatants").select("*"),
    supabase.from("monsters").select("*"),
    supabase.from("battle_map_items").select("id, x, y, weapon_id"),
    supabase.from("characters").select("*"),
  ]);
  for (const read of [combatants, monsters, floor, owners])
    failed("Não foi possível ler a mesa", read.error);

  const friends = new Set(owners.data!.map((c) => c.companion_id).filter(Boolean));
  const grid = {
    cols: layout.cols,
    rows: layout.rows,
    terrain: (isRow(layout.terrain) ? layout.terrain : {}) as Terrain,
  };
  const items = bareItems(layout.items);
  // Bolsa de pertences não ocupa a casa.
  const blocked = items.filter((i) => i.icon !== BAG_ICON).map((i) => cellKey(i.x, i.y));
  const weapons: { id: string; x: number; y: number }[] = [];
  for (const w of floor.data!.filter((i) => i.weapon_id)) {
    const spot = freeCell(grid, new Set(blocked), w) ?? { x: 0, y: 0 };
    blocked.push(cellKey(spot.x, spot.y));
    if (spot.x !== w.x || spot.y !== w.y) weapons.push({ id: w.id, ...spot });
  }
  const plan = planScene(
    grid,
    { npcs: scene.npcs.filter((n) => !friends.has(n.monster_id)) },
    combatants.data!.filter((c) => !leavesScene(c)),
    monsters.data!,
    blocked,
  );
  const map = {
    cols: layout.cols,
    rows: layout.rows,
    background_url: layout.background_url,
    terrain: layout.terrain,
    tile_images: layout.tile_images,
    fog: layout.fog,
    clue_points: layout.clue_points ?? {},
    gm_tile_notes: scene.tile_notes,
  };
  const { error } = await supabase.rpc("mount_scene", {
    _map: map,
    _items: items as unknown as Data,
    _npcs: plan.enter as unknown as Data,
    _moves: plan.move,
    _weapon_moves: weapons,
    _dilemmas: scene.dilemmas.map((d) => ({
      ...d,
      id: UUID.test(d.id) ? d.id : crypto.randomUUID(),
    })),
  });
  if (error) {
    console.error(error);
    if (error.message.includes("combate em andamento")) throw new Error(error.message);
    // Sem código, a resposta se perdeu no caminho: a cena pode ter entrado.
    throw new Error(
      error.code
        ? "A cena não foi montada. Nada mudou na mesa."
        : "Sem resposta do banco. Conferir a mesa antes de repetir.",
    );
  }
  await announceScene(layout.name, scene.read, layout.background_url);
  void import("@/lib/discord-webhook")
    .then((d) => d.postSceneStartToDiscord(layout.name, scene.read))
    .catch((error: unknown) => console.error("Discord:", error));
  const phone = await sendScenePhone(scene);
  return {
    map,
    phone,
    missing: plan.missing,
    friends: scene.npcs.filter((n) => friends.has(n.monster_id)).map((n) => n.name),
    outside: [
      ...plan.enter.filter((c) => c.pos_x == null).map((c) => c.name),
      ...combatants
        .data!.filter((c) => plan.move.some((m) => m.id === c.id && m.pos_x === null))
        .map((c) => c.name),
    ],
  };
}
