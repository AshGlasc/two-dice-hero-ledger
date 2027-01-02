import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Json, TablesInsert } from "@/integrations/supabase/types";
import {
  addToStash,
  isCarried,
  isScrapName,
  itemKey,
  PANTRY_SPACES,
  parseBase,
  removeFromStash,
  SCRAP_NAME,
  stable,
  withLog,
  workshopJob,
  type Base,
  type StashEntry,
} from "@/lib/base";
import { hasClass, HEAL_CLASSES, WORKSHOP_CLASSES, type ClassKey } from "@/lib/classes";
import { assertRoom, overLimit } from "@/lib/inventory";
import { addMoney } from "@/lib/loot";
import { formatMoney } from "@/lib/phone";
import { installMod } from "@/lib/weapon-mod-actions";
import { modEffects } from "@/lib/weapon-mods";
import type { BackpackItem, Weapon } from "@/lib/rpg-queries";

// Toda mudança na base passa por `changeBase`. Nos movimentos entre ficha e base, o item sai
// primeiro de onde está (só um celular consegue) e volta se a chegada falhar.

const ATTEMPTS = 8;

/** Nulo = banco sem a migração 0051: a base fica escondida. */
export const baseQuery = queryOptions({
  queryKey: ["group_base"],
  queryFn: async (): Promise<Base | null> => {
    const { data, error } = await supabase.from("group_base").select("*").eq("id", 1).maybeSingle();
    if (error) {
      if (error.code === "PGRST205" || error.code === "42P01") return null;
      throw error;
    }
    return data ? parseBase(data) : null;
  },
});

/** Grava só se ninguém mexeu desde a leitura. A mudança devolve um texto para recusar. */
export async function changeBase(change: (base: Base) => Base | string) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { data: row, error } = await supabase.from("group_base").select("*").eq("id", 1).single();
    if (error) throw new Error(error.message);
    const next = change(parseBase(row));
    if (typeof next === "string") throw new Error(next);
    const { data: saved, error: saveError } = await supabase
      .from("group_base")
      .update({
        money: next.money,
        stash: next.stash as unknown as NonNullable<Json>,
        healed: next.healed,
        log: next.log as unknown as NonNullable<Json>,
        version: row.version + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1)
      .eq("version", row.version)
      .select("id");
    if (saveError) throw new Error(saveError.message);
    if (saved.length > 0) return;
  }
  throw new Error("A base mudou em outra tela. Repetir a ação.");
}

/**
 * Manda algo que já saiu da ficha para a base. Se não entrar, devolve; se a resposta se perdeu mas a
 * gravação chegou (o registro prova), não devolve, para não duplicar.
 */
async function sendToBase(change: (base: Base) => Base | string, undo: () => Promise<void>) {
  const op = crypto.randomUUID();
  try {
    await changeBase((base) => {
      const next = change(base);
      if (typeof next === "string") return next;
      const [line, ...rest] = next.log;
      return { ...next, log: [{ ...line!, id: op }, ...rest] };
    });
  } catch (cause) {
    const { data, error } = await supabase.from("group_base").select("*").eq("id", 1).single();
    // Sem como conferir: melhor o mestre repor do que o item existir duas vezes.
    if (error) throw cause;
    if (parseBase(data).log.some((line) => line.id === op)) return;
    await undo();
    throw cause;
  }
}

/** Confere o espaço antes de tirar qualquer coisa da ficha. */
async function assertPantry(entry: StashEntry) {
  const { data, error } = await supabase.from("group_base").select("*").eq("id", 1).single();
  if (error) throw new Error(error.message);
  if (!addToStash(parseBase(data).stash, entry, PANTRY_SPACES))
    throw new Error("Despensa sem espaço.");
}

type Owner = { characterId: string; name: string };
/** O personagem deste aparelho; nulo no aparelho sem ficha (ou do mestre). */
type Actor = Owner | null;

/** Confere a classe na ficha de agora e devolve o nome para o registro. */
async function assertClass(actor: Actor, keys: ClassKey[], isMaster: boolean) {
  if (isMaster) return "Mestre";
  if (!actor) throw new Error("Sem personagem neste aparelho.");
  const { data, error } = await supabase
    .from("characters")
    .select("*")
    .eq("id", actor.characterId)
    .single();
  if (error) throw new Error(error.message);
  if (!hasClass(data, keys)) throw new Error(`${actor.name} não tem a classe para isso.`);
  return actor.name;
}

const itemData = (row: BackpackItem) => {
  const {
    id: _id,
    character_id: _c,
    created_at: _t,
    quantity: _q,
    equipped: _e,
    document_seen: _s,
    ...data
  } = row as BackpackItem & { document_seen?: boolean };
  return data as Record<string, unknown>;
};

/** Põe na mochila, juntando com a linha idêntica. */
async function putInBackpack(characterId: string, data: Record<string, unknown>, quantity: number) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { data: rows, error } = await supabase
      .from("backpack_items")
      .select("*")
      .eq("character_id", characterId)
      .eq("name", data["name"] as string);
    if (error) throw new Error(error.message);
    const same = rows.find((x) => isScrapName(x.name) || stable(itemData(x)) === stable(data));
    if (!same) break;
    const { data: saved, error: saveError } = await supabase
      .from("backpack_items")
      .update({ quantity: same.quantity + quantity })
      .eq("id", same.id)
      .eq("quantity", same.quantity)
      .select("id");
    if (saveError) throw new Error(saveError.message);
    if (saved.length > 0) return;
  }
  const { error } = await supabase.from("backpack_items").insert({
    ...data,
    character_id: characterId,
    quantity,
    equipped: false,
  } as TablesInsert<"backpack_items">);
  if (error) throw new Error(error.message);
}

export async function depositItem(
  item: BackpackItem,
  quantity: number,
  who: { characterId: string; name: string },
) {
  // Sem espaço, nada sai da mochila: nem desequipa.
  await assertPantry({
    uid: "",
    kind: "item",
    name: item.name,
    quantity: Math.min(quantity, item.quantity),
    data: itemData(item),
  });
  const table = supabase.from("backpack_items");
  const { data: taken, error } = await (
    quantity >= item.quantity
      ? table.delete()
      : table.update({ quantity: item.quantity - quantity })
  )
    .eq("id", item.id)
    .eq("character_id", who.characterId)
    .eq("quantity", item.quantity)
    .select("*");
  if (error) throw new Error(error.message);
  const row = taken[0];
  if (!row) throw new Error("A mochila mudou em outra tela. Repetir a ação.");
  const data = itemData(row);
  const moved = Math.min(quantity, item.quantity);
  const entry: StashEntry = {
    uid: crypto.randomUUID(),
    kind: "item",
    name: row.name,
    quantity: moved,
    data,
  };
  await sendToBase(
    (base) => {
      const stash = addToStash(base.stash, entry, PANTRY_SPACES);
      if (!stash) return "Despensa sem espaço.";
      return withLog({ ...base, stash }, who.name, `guardou ${moved}× ${row.name}`);
    },
    async () => {
      // A linha inteira saiu: volta igual, ainda equipada.
      if (quantity < item.quantity) return putInBackpack(who.characterId, data, moved);
      const { error: back } = await supabase.from("backpack_items").insert(row);
      if (back) throw new Error(back.message);
    },
  );
}

export async function depositWeapon(weapon: Weapon, who: { characterId: string; name: string }) {
  if (!isCarried(weapon)) throw new Error("Essa arma não está com o personagem.");
  await assertPantry({ uid: "", kind: "weapon", name: weapon.name, quantity: 1, data: {} });
  const { data: taken, error } = await supabase
    .from("weapons")
    .delete()
    .eq("id", weapon.id)
    .eq("character_id", who.characterId)
    .neq("hand_slot", "ground")
    .select("*");
  if (error) throw new Error(error.message);
  const row = taken[0];
  if (!row) throw new Error("A arma mudou em outra tela. Repetir a ação.");
  const { character_id: _c, created_at: _t, ...data } = row;
  const entry: StashEntry = {
    uid: crypto.randomUUID(),
    kind: "weapon",
    name: row.name,
    quantity: 1,
    data,
  };
  await sendToBase(
    (base) => {
      const stash = addToStash(base.stash, entry, PANTRY_SPACES);
      if (!stash) return "Despensa sem espaço.";
      return withLog({ ...base, stash }, who.name, `guardou ${row.name}`);
    },
    async () => {
      const { error: back } = await supabase.from("weapons").insert(row);
      if (back) throw new Error(back.message);
    },
  );
}

export async function depositMoney(amount: number, who: { characterId: string; name: string }) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error("Valor inválido.");
  const { data: c, error } = await supabase
    .from("characters")
    .select("money")
    .eq("id", who.characterId)
    .single();
  if (error) throw new Error(error.message);
  if (c.money < amount) throw new Error("Rupias insuficientes na carteira.");
  const { data: paid, error: payError } = await supabase
    .from("characters")
    .update({ money: c.money - amount })
    .eq("id", who.characterId)
    .eq("money", c.money)
    .select("id");
  if (payError) throw new Error(payError.message);
  if (!paid.length) throw new Error("A carteira mudou em outra tela. Repetir a ação.");
  await sendToBase(
    (base) =>
      withLog(
        { ...base, money: base.money + amount },
        who.name,
        `guardou ${formatMoney(amount)} rupias`,
      ),
    () => addMoney(who.characterId, amount),
  );
}

export async function withdrawMoney(amount: number, who: { characterId: string; name: string }) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error("Valor inválido.");
  await changeBase((base) =>
    base.money < amount
      ? "Não há tantas rupias no estoque."
      : withLog(
          { ...base, money: base.money - amount },
          who.name,
          `pegou ${formatMoney(amount)} rupias`,
        ),
  );
  try {
    await addMoney(who.characterId, amount);
  } catch (cause) {
    await changeBase((base) =>
      withLog({ ...base, money: base.money + amount }, who.name, "devolveu o que não chegou"),
    );
    throw cause;
  }
}

/**
 * Tira da despensa e entrega. Jogador sem espaço é barrado antes; o mestre passa do limite e
 * recebe o texto do aviso.
 */
export async function withdraw(
  entry: StashEntry,
  quantity: number,
  who: { characterId: string; name: string },
  isMaster: boolean,
) {
  const weapon = entry.kind === "weapon";
  if (!isMaster) await assertRoom(who.characterId, { name: entry.name, weapon });
  await changeBase((base) => {
    const stash = removeFromStash(base.stash, entry.uid, quantity);
    if (!stash) return "Alguém já pegou.";
    return withLog(
      { ...base, stash },
      who.name,
      weapon ? `pegou ${entry.name}` : `pegou ${quantity}× ${entry.name}`,
    );
  });
  try {
    if (weapon) {
      const { error } = await supabase
        .from("weapons")
        .insert({ ...entry.data, character_id: who.characterId } as TablesInsert<"weapons">);
      // Chave repetida: a arma já chegou numa tentativa anterior.
      if (error && error.code !== "23505") throw new Error(error.message);
    } else await putInBackpack(who.characterId, entry.data, quantity);
  } catch (cause) {
    await changeBase((base) => {
      const back = { ...entry, uid: crypto.randomUUID(), quantity };
      // Volta mesmo com a despensa cheia: nada some.
      const stash = addToStash(base.stash, back, Infinity)!;
      return withLog({ ...base, stash }, who.name, `devolveu ${entry.name}, que não chegou`);
    });
    throw cause;
  }
  return isMaster ? overLimit(who.characterId) : null;
}

/**
 * Conserta (sem custo) ou fabrica munição (1 sucata da despensa). A arma só enche se ainda está
 * como foi lida; se não encher, a sucata volta.
 */
export async function serviceWeapon(
  weaponId: string,
  owner: Owner,
  actor: Actor,
  isMaster: boolean,
) {
  // Em combate, recarregar gasta a vez pela tela Agir: a base não é atalho.
  if (!isMaster) await assertOutOfCombat();
  const by = await assertClass(actor, WORKSHOP_CLASSES, isMaster);
  const { data: weapon, error } = await supabase
    .from("weapons")
    .select("*")
    .eq("id", weaponId)
    .eq("character_id", owner.characterId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!weapon || !isCarried(weapon)) throw new Error("A arma mudou em outra tela.");
  const job = workshopJob(weapon);
  if (!job) throw new Error("Nada a fazer nessa arma.");
  const max = modEffects(weapon).usesMax;
  const text = job === "consertar" ? `consertou ${weapon.name}` : `recarregou ${weapon.name}`;

  let scrap: StashEntry | undefined;
  if (job === "municao")
    await changeBase((base) => {
      scrap = base.stash.find((e) => e.kind === "item" && itemKey(e.name) === itemKey(SCRAP_NAME));
      const stash = scrap && removeFromStash(base.stash, scrap.uid, 1);
      if (!stash) return "Falta sucata na despensa.";
      return withLog({ ...base, stash }, by, text);
    });
  const giveBack = async () => {
    if (!scrap) return;
    const back = { ...scrap, uid: crypto.randomUUID(), quantity: 1 };
    await changeBase((base) =>
      withLog(
        { ...base, stash: addToStash(base.stash, back, Infinity)! },
        by,
        "devolveu a sucata não usada",
      ),
    );
  };

  const { data: saved, error: saveError } = await supabase
    .from("weapons")
    .update({ uses_current: max })
    .eq("id", weapon.id)
    .eq("character_id", owner.characterId)
    .eq("uses_current", weapon.uses_current)
    .select("id");
  if (saveError) {
    // A resposta pode ter se perdido com a arma já cheia: devolver aí daria munição de graça.
    const { data: now } = await supabase
      .from("weapons")
      .select("uses_current")
      .eq("id", weapon.id)
      .maybeSingle();
    if (now && now.uses_current < max) await giveBack();
    throw new Error(saveError.message);
  }
  if (!saved.length) {
    await giveBack();
    throw new Error("A arma mudou em outra tela. Repetir a ação.");
  }
  if (job === "consertar") await changeBase((base) => withLog(base, by, text));
}

async function assertOutOfCombat() {
  const { data, error } = await supabase.from("combat_state").select("active").maybeSingle();
  if (error) throw new Error(error.message);
  if (data?.active) throw new Error("Só fora de combate.");
}

/** Instala pela base, com as mesmas regras da mochila: a peça sai da mochila do dono da arma. */
export async function installAtBase(
  itemId: string,
  weaponId: string,
  actor: Actor,
  isMaster: boolean,
) {
  if (!isMaster) await assertOutOfCombat();
  const by = await assertClass(actor, WORKSHOP_CLASSES, isMaster);
  const { weapon, mod } = await installMod(itemId, weaponId);
  await changeBase((base) => withLog(base, by, `instalou ${mod.name} em ${weapon.name}`));
}

/**
 * Melhora cada ferimento do paciente em um degrau. Só Médico, uma vez por paciente por descanso;
 * o mestre, sempre.
 */
export async function healWounds(patient: Owner, actor: Actor, isMaster: boolean) {
  if (!isMaster) await assertOutOfCombat();
  const by = await assertClass(actor, HEAL_CLASSES, isMaster);
  const { data: wounds, error } = await supabase
    .from("body_parts")
    .select("state")
    .eq("character_id", patient.characterId)
    .in("state", [1, 2]);
  if (error) throw new Error(error.message);
  if (!wounds.length) throw new Error("Sem ferimentos.");
  await changeBase((base) => {
    if (!isMaster && base.healed.includes(patient.characterId))
      return "Ferimentos já tratados desde o último descanso.";
    const healed = isMaster ? base.healed : [...base.healed, patient.characterId];
    return withLog({ ...base, healed }, by, `tratou os ferimentos de ${patient.name}`);
  });
  // Primeiro os leves, para um grave não pular dois degraus.
  for (const [from, to] of [
    [1, 0],
    [2, 1],
  ] as const) {
    const { error: saveError } = await supabase
      .from("body_parts")
      .update({ state: to })
      .eq("character_id", patient.characterId)
      .eq("state", from);
    if (saveError) {
      if (!isMaster)
        await changeBase((base) => ({
          ...base,
          healed: base.healed.filter((id) => id !== patient.characterId),
        }));
      throw new Error(saveError.message);
    }
  }
}
