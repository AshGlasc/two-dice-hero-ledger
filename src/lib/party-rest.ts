import { supabase } from "@/integrations/supabase/client";
import { withLog, worsen } from "@/lib/base";
import { changeBase } from "@/lib/base-actions";
import { changeHp } from "@/lib/combat";
import { isDominated, SHUT_MIND } from "@/lib/dominate";
import type { GroupData } from "@/lib/rpg-queries";
import { changeSanity } from "@/lib/sanity-actions";
import { maxEnergyFor } from "@/lib/survival";

type Rest = {
  /** PV devolvidos a quem está em cena. */
  heal: number;
  wounds: boolean;
  sanity: number;
  reason: string;
};

/** Descanso do grupo: energia cheia, PV, ferimentos, condições e sanidade. */
export async function partyRest(group: GroupData, { heal, wounds, sanity, reason }: Rest) {
  // 1. Restaura a energia de cada personagem
  for (const ch of group.characters) {
    const energyMax = maxEnergyFor(
      ch,
      bonusOf(group, ch.id, "vigor"),
      bonusOf(group, ch.id, "vontade"),
    );
    const { error } = await supabase
      .from("characters")
      .update({ energia_atual: energyMax, energia_maxima: energyMax })
      .eq("id", ch.id);
    if (error) throw error;
  }
  const ids = group.characters.map((c) => c.id);
  // 2. Quem está em combate recupera PV (o PV só existe em combate)
  const { data: fighters, error: readError } = await supabase
    .from("combatants")
    .select("*")
    .eq("kind", "character");
  if (readError) throw readError;
  for (const fighter of fighters) {
    // Quem está no chão não levanta dormindo: precisa de socorro.
    if ((fighter.hp_current ?? 0) <= 0 && fighter.downed) continue;
    const max = fighter.hp_max ?? 0;
    const next = changeHp(fighter.hp_current ?? 0, heal, max);
    if (next === fighter.hp_current) continue;
    const { error: healError } = await supabase
      .from("combatants")
      .update({ hp_current: next })
      .eq("id", fighter.id);
    if (healError) throw healError;
  }
  // 3. Cada ferimento melhora um nível (primeiro os leves, para um grave não pular dois)
  if (wounds)
    for (const [from, to] of [
      [1, 0],
      [2, 1],
    ] as const) {
      const { error: woundError } = await supabase
        .from("body_parts")
        .update({ state: to })
        .eq("state", from)
        .in("character_id", ids);
      if (woundError) throw woundError;
    }
  // 4. Limpa condições temporárias dos combatentes
  const { data: scene, error: sceneError } = await supabase
    .from("combatants")
    .select("id, conditions, controller_id");
  if (sceneError) throw sceneError;
  // Dominado volta a ser hostil, e chefe de mente fechada continua assim.
  const special = scene.filter((x) => isDominated(x) || x.conditions.includes(SHUT_MIND));
  const others = scene.filter((x) => !special.includes(x)).map((x) => x.id);
  const results = await Promise.all([
    ...special.map((x) =>
      supabase
        .from("combatants")
        .update({
          conditions: x.conditions.filter((c) => c === SHUT_MIND),
          condition_durations: {},
          ...(isDominated(x) ? { controller_id: null } : {}),
        })
        .eq("id", x.id),
    ),
    ...(others.length > 0
      ? [
          supabase
            .from("combatants")
            .update({ conditions: [], condition_durations: {} })
            .in("id", others),
        ]
      : []),
  ]);
  for (const { error } of results) if (error) throw error;
  // 5. Por último: se algo acima falhar, repetir o descanso não devolve sanidade em dobro
  if (sanity > 0)
    for (const ch of group.characters) await changeSanity(ch.id, sanity, reason, { quiet: true });
}

const bonusOf = (group: GroupData, id: string, key: string) =>
  group.skills.find((s) => s.character_id === id && s.skill_key === key)?.bonus ?? 0;

/**
 * Descanso na base, liberado pelo mestre: fome e sede pioram um degrau; PV e energia voltam, +1 de
 * sanidade e as condições somem. Ferimento e infecção ficam como estão.
 */
export async function restAtBase(group: GroupData) {
  const alive = group.characters.filter((c) => !c.died_at);
  const rested = [];
  for (const ch of alive) {
    const states =
      "hunger_state" in ch
        ? { hunger_state: worsen(ch.hunger_state), thirst_state: worsen(ch.thirst_state) }
        : {};
    const next = { ...ch, ...states };
    const energyMax = maxEnergyFor(
      next,
      bonusOf(group, ch.id, "vigor"),
      bonusOf(group, ch.id, "vontade"),
    );
    const { error } = await supabase
      .from("characters")
      .update({
        ...states,
        energia_maxima: energyMax,
        energia_atual: Math.min(ch.energia_atual, energyMax),
      })
      .eq("id", ch.id);
    if (error) throw error;
    rested.push(next);
  }
  await partyRest(
    { ...group, characters: rested },
    { heal: Number.MAX_SAFE_INTEGER, wounds: false, sanity: 1, reason: "Descanso na base" },
  );
  // Cada um volta a poder tratar os ferimentos.
  await changeBase((base) =>
    withLog({ ...base, healed: [] }, "Mestre", "o grupo descansou na base"),
  );
}
