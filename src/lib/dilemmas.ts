import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { giveCatalogItem } from "@/lib/give-item";
import { asSide, type SideKey } from "@/lib/sides";

export const MARKS_PER_POINT = 3;
export const MAX_OPTIONS = 4;

/** O que o jogador vê de cada opção. */
export type DilemmaOption = {
  id: string;
  text: string;
  skill_key: string | null;
  skill_min: number;
};

/** O que só o mestre vê: a recompensa e o preço de cada opção. */
export type DilemmaOutcome = {
  mark: boolean;
  money: number;
  item_id: string;
  secret: string;
  clue_title: string;
  clue_body: string;
  price: string;
  side: SideKey | "";
};

export type DilemmaResult = {
  text: string;
  mark: boolean;
  money: number;
  item: string | null;
  secret: string;
  clue: string;
  /** Lado de cada opção que alguém escolheu. */
  sides: Record<string, SideKey>;
};

export type Dilemma = Tables<"dilemmas">;
export type DilemmaVote = Tables<"dilemma_votes">;
/** O jogador nunca baixa `outcomes`: lá estão as recompensas e os preços ainda secretos. */
export type PlayerDilemma = Pick<
  Dilemma,
  "id" | "situation" | "character_id" | "options" | "status" | "result" | "item_status" | "created_at" | "resolved_at"
>;

export const EMPTY_OUTCOME: DilemmaOutcome = {
  mark: true,
  money: 0,
  item_id: "",
  secret: "",
  clue_title: "",
  clue_body: "",
  price: "",
  side: "",
};

const asObject = (raw: unknown): Record<string, unknown> =>
  raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
const asText = (raw: unknown) => (typeof raw === "string" ? raw : "");
const asCount = (raw: unknown) => {
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function parseOptions(raw: unknown): DilemmaOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(asObject).flatMap((o) => {
    const id = asText(o["id"]);
    if (!id) return [];
    return [
      {
        id,
        text: asText(o["text"]),
        skill_key: asText(o["skill_key"]) || null,
        skill_min: asCount(o["skill_min"]),
      },
    ];
  });
}

export function parseOutcome(raw: unknown, optionId: string): DilemmaOutcome {
  const o = asObject(asObject(raw)[optionId]);
  return {
    mark: o["mark"] === true,
    money: asCount(o["money"]),
    item_id: asText(o["item_id"]),
    secret: asText(o["secret"]),
    clue_title: asText(o["clue_title"]),
    clue_body: asText(o["clue_body"]),
    price: asText(o["price"]),
    side: asSide(o["side"]),
  };
}

export function parseResult(raw: unknown): DilemmaResult | null {
  if (!raw) return null;
  const o = asObject(raw);
  return {
    text: asText(o["text"]),
    mark: o["mark"] === true,
    money: asCount(o["money"]),
    item: asText(o["item"]) || null,
    secret: asText(o["secret"]),
    clue: asText(o["clue"]),
    sides: Object.fromEntries(
      Object.entries(asObject(o["sides"])).flatMap(([id, raw]) => {
        const side = asSide(raw);
        return side ? [[id, side]] : [];
      }),
    ),
  };
}

/** Por que o dilema ainda não pode ser guardado ou enviado (null = pode). */
export function dilemmaProblem(situation: string, options: Pick<DilemmaOption, "text" | "skill_key">[]) {
  if (!situation.trim()) return "Falta a situação.";
  if (options.length < 2) return "O dilema exige pelo menos 2 opções.";
  if (options.some((o) => !o.text.trim())) return "Há opção sem texto.";
  if (options.every((o) => o.skill_key)) return "Pelo menos uma opção deve ficar livre de perícia.";
  return null;
}

/** Votos por opção e as que estão na frente (mais de uma = empate). */
export function tallyVotes(votes: Pick<DilemmaVote, "option_id">[]) {
  const counts: Record<string, number> = {};
  for (const v of votes) counts[v.option_id] = (counts[v.option_id] ?? 0) + 1;
  const top = Math.max(0, ...Object.values(counts));
  return { counts, leaders: Object.keys(counts).filter((id) => counts[id] === top) };
}

/** Decisões que envolvem este personagem: as dele e as da mesa. */
export const isForCharacter = (d: Pick<Dilemma, "character_id">, characterId: string) =>
  d.character_id === null || d.character_id === characterId;

export const masterDilemmasQuery = queryOptions({
  queryKey: ["dilemmas", "master"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("dilemmas")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const playerDilemmasQuery = queryOptions({
  queryKey: ["dilemmas", "player"],
  queryFn: async (): Promise<PlayerDilemma[]> => {
    const { data, error } = await supabase
      .from("dilemmas")
      .select("id, situation, character_id, options, status, result, item_status, created_at, resolved_at")
      .neq("status", "draft")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const dilemmaVotesQuery = queryOptions({
  queryKey: ["dilemma_votes"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("dilemma_votes")
      .select("*")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data;
  },
});

export async function saveDilemma(input: {
  situation: string;
  characterId: string | null;
  options: DilemmaOption[];
  outcomes: Record<string, DilemmaOutcome>;
  send: boolean;
  /** Rascunho que está sendo reescrito. */
  draftId?: string;
}) {
  const row = {
    situation: input.situation.trim(),
    character_id: input.characterId,
    options: input.options.map((o) => ({ ...o, text: o.text.trim() })) as unknown as NonNullable<Json>,
    outcomes: input.outcomes as unknown as NonNullable<Json>,
    status: input.send ? "open" : "draft",
  };
  if (!input.draftId) {
    const { error } = await supabase.from("dilemmas").insert(row);
    if (error) throw new Error(error.message);
    return;
  }
  const { data, error } = await supabase
    .from("dilemmas")
    .update(row)
    .eq("id", input.draftId)
    .eq("status", "draft")
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("esse dilema já foi enviado");
}

/**
 * Entrega o item do dilema. Marca como entregue antes, para duas telas nunca entregarem o mesmo
 * item; se a entrega falhar, volta a ficar pendente para o mestre tentar de novo.
 */
export async function deliverDilemmaItem(dilemmaId: string) {
  const { data: claimed, error } = await supabase
    .from("dilemmas")
    .update({ item_status: "delivered" })
    .eq("id", dilemmaId)
    .eq("item_status", "pending")
    .select("chosen_option, outcomes, item_to")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!claimed) return; // Não havia item, ou outra tela já entregou.
  try {
    const itemId = parseOutcome(claimed.outcomes, claimed.chosen_option ?? "").item_id;
    const { data: item, error: itemError } = await supabase
      .from("catalog_items")
      .select("*")
      .eq("id", itemId)
      .maybeSingle();
    if (itemError) throw itemError;
    if (!item) throw new Error("O item foi apagado do catálogo.");
    if (!claimed.item_to) throw new Error("O personagem que receberia o item não existe mais.");
    await giveCatalogItem(item, claimed.item_to);
  } catch (cause) {
    await supabase.from("dilemmas").update({ item_status: "pending" }).eq("id", dilemmaId);
    throw new Error((cause as { message?: string }).message ?? "erro desconhecido");
  }
}

export async function answerDilemma(dilemmaId: string, characterId: string, optionId: string) {
  const { error } = await supabase.rpc("answer_dilemma", {
    _dilemma: dilemmaId,
    _character: characterId,
    _option: optionId,
  });
  if (error) throw new Error(error.message);
}

export async function closeDilemma(dilemmaId: string, optionId: string, itemTo: string | null) {
  const { error } = await supabase.rpc("close_dilemma", {
    _dilemma: dilemmaId,
    _option: optionId,
    ...(itemTo ? { _item_to: itemTo } : {}),
  });
  if (error) throw new Error(error.message);
}
