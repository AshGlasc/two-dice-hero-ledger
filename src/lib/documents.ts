import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type ItemDocument = Tables<"documents">;
export type DocumentDraft = Pick<ItemDocument, "body" | "image_url" | "link">;

export const EMPTY_DOCUMENT: DocumentDraft = { body: "", image_url: "", link: "" };

/** Só endereço de site: nada que rode código na tela de quem abre. */
export function safeLink(link: string): string | null {
  try {
    const url = new URL(link.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

export const isEmptyDocument = (d: DocumentDraft) =>
  !d.body.trim() && !d.image_url.trim() && !d.link.trim();

/** O conteúdo só é baixado quando alguém abre: a foto pesaria em toda leitura da mochila. */
export const documentQuery = (id: string) =>
  queryOptions({
    queryKey: ["documents", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

/** Grava o arquivo do item e devolve o id; vazio solta o arquivo (cópias já entregues continuam). */
export async function saveDocument(id: string | null, draft: DocumentDraft) {
  if (isEmptyDocument(draft)) return null;
  const values = {
    body: draft.body.trim(),
    image_url: draft.image_url.trim(),
    link: draft.link.trim(),
  };
  if (id) {
    const { data, error } = await supabase
      .from("documents")
      .update(values)
      .eq("id", id)
      .select("id");
    if (error) throw error;
    if (data.length) return id;
  }
  const { data, error } = await supabase.from("documents").insert(values).select("id").single();
  if (error) throw error;
  return data.id;
}

/** Arquivos recém-pegos que o dono ainda não fechou. A chave começa em "sheet" para vir ao vivo. */
export const unseenDocumentsQuery = (characterId: string) =>
  queryOptions({
    queryKey: ["sheet", characterId, "documents"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("backpack_items")
        .select("id, name, notes, image_url, document_id")
        .eq("character_id", characterId)
        .eq("document_seen", false)
        .not("document_id", "is", null)
        .order("created_at", { ascending: true });
      // Antes da migração 0036 as colunas não existem: ninguém tem arquivo.
      if (error) {
        if (error.code === "42703" || error.code === "PGRST204") return [];
        throw error;
      }
      return data;
    },
  });

export async function markDocumentSeen(itemId: string) {
  const { error } = await supabase
    .from("backpack_items")
    .update({ document_seen: true })
    .eq("id", itemId);
  if (error) throw error;
}
