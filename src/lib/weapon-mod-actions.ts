import { supabase } from "@/integrations/supabase/client";
import { assertRoom } from "@/lib/inventory";
import { hasPerk } from "@/lib/fungus-tree";
import { isFungusFree } from "@/lib/infection";
import type { BackpackItem, Weapon } from "@/lib/rpg-queries";
import { changeSanity } from "@/lib/sanity-actions";
import { needsScar } from "@/lib/sanity";
import {
  BLOOD_HP,
  FUNGAL_SANITY,
  graftPerk,
  installBlock,
  isGraft,
  modByKey,
  modEffects,
  type ModKey,
  type WeaponMod,
} from "@/lib/weapon-mods";

const list = (mods: string[]) => `{${mods.join(",")}}`;

async function freshWeapon(id: string): Promise<Weapon> {
  const { data, error } = await supabase.from("weapons").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Essa arma não existe mais.");
  return data;
}

/** Outra tela mudou antes: aqui é certo que nada foi gravado. Erro de rede não dá essa certeza. */
class Conflict extends Error {}

/** Troca a lista de melhorias só se ninguém mexeu nela enquanto isso. */
async function saveMods(weapon: Weapon, mods: string[]) {
  const usesMax = modEffects({ ...weapon, mods }).usesMax;
  const { data, error } = await supabase
    .from("weapons")
    .update({
      mods,
      // Tirar o pente não deixa munição sobrando além do que cabe.
      ...(weapon.uses_max > 0 && weapon.uses_current > usesMax ? { uses_current: usesMax } : {}),
    })
    .eq("id", weapon.id)
    .eq("character_id", weapon.character_id)
    .filter("mods", "eq", list(weapon.mods))
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Conflict("A arma mudou em outra tela. Repetir a ação.");
}

/** A arma tem esta peça agora? null = não deu para saber. */
async function hasMod(weaponId: string, key: ModKey): Promise<boolean | null> {
  return freshWeapon(weaponId).then(
    (w) => w.mods.includes(key),
    () => null,
  );
}

const lostPiece = (mod: WeaponMod, weapon: Weapon) =>
  new Error(
    `A conexão caiu no meio da troca. ${mod.name} pode estar em ${weapon.name} ou na mochila; se sumiu, o mestre entrega de novo.`,
  );

/** Tira uma unidade da mochila; só um aparelho consegue. */
async function takePiece(item: BackpackItem) {
  const change =
    item.quantity > 1
      ? supabase.from("backpack_items").update({ quantity: item.quantity - 1 })
      : supabase.from("backpack_items").delete();
  const { data, error } = await change
    .eq("id", item.id)
    .eq("character_id", item.character_id)
    .eq("quantity", item.quantity)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Conflict("A mochila mudou em outra tela. Repetir a ação.");
}

async function putPiece(characterId: string, mod: WeaponMod) {
  const { data: pieces, error: readError } = await supabase
    .from("backpack_items")
    .select("*")
    .eq("character_id", characterId)
    .eq("mod_key", mod.key);
  if (readError) throw new Error(readError.message);
  const same = pieces?.[0];
  if (same) {
    const { data, error } = await supabase
      .from("backpack_items")
      .update({ quantity: same.quantity + 1 })
      .eq("id", same.id)
      .eq("quantity", same.quantity)
      .select("id");
    // Com erro de rede pode ter gravado: inserir outra linha duplicaria a peça.
    if (error) throw new Error(error.message);
    if (data.length) return;
  }
  const { error } = await supabase.from("backpack_items").insert({
    character_id: characterId,
    name: mod.name,
    notes: `${mod.description} Efeito: ${mod.text}. Serve em ${mod.fits}.`,
    category: "equipment",
    quantity: 1,
    mod_key: mod.key,
  });
  if (error) throw new Error(error.message);
}

/** Instala a peça da mochila na arma. Peça viva cobra sanidade depois de presa. */
export async function installMod(itemId: string, weaponId: string) {
  const weapon = await freshWeapon(weaponId);
  const { data: owner, error } = await supabase
    .from("characters")
    .select("*")
    .eq("id", weapon.character_id)
    .single();
  if (error) throw new Error(error.message);

  const { data: piece, error: pieceError } = await supabase
    .from("backpack_items")
    .select("*")
    .eq("id", itemId)
    .maybeSingle();
  if (pieceError) throw new Error(pieceError.message);
  const mod = modByKey(piece?.mod_key);
  if (!piece || !mod || piece.character_id !== weapon.character_id)
    throw new Error("Essa peça não está mais na mochila.");
  const block = installBlock(weapon, mod);
  if (block) throw new Error(`${weapon.name}: ${block}.`);
  if (mod.fungal && isFungusFree(owner))
    throw new Error("Corpo sem fungo: a peça viva não encontra onde se prender.");
  if (mod.fungal && needsScar(owner))
    throw new Error("A mente cedeu. A cicatriz vem antes da instalação.");

  await takePiece(piece).catch((cause) => {
    throw cause instanceof Conflict ? cause : lostPiece(mod, weapon);
  });
  try {
    await saveMods(weapon, [...weapon.mods, mod.key]);
  } catch (cause) {
    // A resposta pode ter se perdido com a peça já presa: só devolve se ela não entrou.
    const entered = cause instanceof Conflict ? false : await hasMod(weapon.id, mod.key);
    if (entered === null) throw lostPiece(mod, weapon);
    if (!entered) {
      await putPiece(piece.character_id, mod).catch(() => {
        throw lostPiece(mod, weapon);
      });
      throw cause;
    }
  }
  if (mod.fungal)
    await changeSanity(weapon.character_id, -FUNGAL_SANITY, `instalou ${mod.name} na arma`);
  return { weapon, mod };
}

/** Faz crescer um enxerto na arma. Custa sanidade, como toda peça viva. */
export async function graftMod(weaponId: string, key: ModKey) {
  const weapon = await freshWeapon(weaponId);
  const mod = modByKey(key)!;
  const { data: owner, error } = await supabase
    .from("characters")
    .select("*")
    .eq("id", weapon.character_id)
    .single();
  if (error) throw new Error(error.message);
  if (!isGraft(key) || !hasPerk(owner, graftPerk(key)) || owner.died_at)
    throw new Error("O enxerto não encontra onde crescer.");
  const block = installBlock(weapon, mod);
  if (block) throw new Error(`${weapon.name}: ${block}.`);
  if (needsScar(owner)) throw new Error("A mente cedeu. A cicatriz vem antes do enxerto.");
  try {
    await saveMods(weapon, [...weapon.mods, key]);
  } catch (cause) {
    // A resposta pode ter se perdido com o enxerto já preso: aí a sanidade ainda é cobrada.
    if (cause instanceof Conflict || !(await hasMod(weapon.id, key))) throw cause;
  }
  await changeSanity(weapon.character_id, -FUNGAL_SANITY, `enxertou ${mod.name} na arma`);
  return { weapon, mod };
}

/** Troca BLOOD_HP por munição. PV e carga só mudam se ainda são os que a tela mostrava. */
export async function drinkBlood(combatantId: string, hp: number, weapon: Weapon, next: number) {
  const moveHp = (from: number, to: number) =>
    supabase
      .from("combatants")
      .update({ hp_current: to })
      .eq("id", combatantId)
      .eq("hp_current", from)
      .select("id");
  const paid = await moveHp(hp, hp - BLOOD_HP);
  if (paid.error) throw new Error(paid.error.message);
  if (!paid.data.length) throw new Error("Os PV mudaram em outra tela. Repetir a ação.");
  const { data, error } = await supabase
    .from("weapons")
    .update({ uses_current: next })
    .eq("id", weapon.id)
    .eq("character_id", weapon.character_id)
    .eq("uses_current", weapon.uses_current)
    .select("id");
  if (!error && data.length) return;
  // Com erro de rede a carga pode ter entrado: o sangue só volta se ela não entrou.
  if (error && (await freshWeapon(weapon.id).catch(() => null))?.uses_current === next) return;
  const back = await moveHp(hp - BLOOD_HP, hp);
  if (back.error || !back.data.length)
    throw new Error(`A arma não bebeu, e ${BLOOD_HP} PV se perderam no caminho. O mestre devolve.`);
  throw new Error("A arma mudou em outra tela. Repetir a ação.");
}

/** Tira a melhoria e devolve a peça para a mochila; enxerto morre ao sair. */
export async function removeMod(weaponId: string, key: ModKey, isMaster = false) {
  const weapon = await freshWeapon(weaponId);
  const mod = modByKey(key)!;
  if (!weapon.mods.includes(key)) throw new Error("Essa melhoria já foi tirada.");
  if (weapon.hand_slot === "ground") throw new Error("A arma está no chão.");
  // A peça volta para a mochila: quem está sem espaço não tira (enxerto some, não volta).
  if (!isMaster && !isGraft(key)) await assertRoom(weapon.character_id, { name: mod.name });
  try {
    await saveMods(
      weapon,
      weapon.mods.filter((k) => k !== key),
    );
  } catch (cause) {
    // Ainda na arma: nada mudou. Se saiu ou não deu para saber, avisa em vez de arriscar duplicar.
    if (cause instanceof Conflict || (await hasMod(weapon.id, key))) throw cause;
    throw lostPiece(mod, weapon);
  }
  if (isGraft(key)) return;
  try {
    await putPiece(weapon.character_id, mod);
  } catch {
    // Pôr de volta na arma poderia duplicar a peça, se ela chegou à mochila sem a resposta.
    throw lostPiece(mod, weapon);
  }
}
