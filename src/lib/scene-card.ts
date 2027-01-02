// Cartão de cena: o aviso em tela cheia que os jogadores recebem quando o mestre monta um lugar.

/** `image`: "map" = o fundo do mapa (lido de `battle_map`, sem guardar de novo); "" = sem imagem. */
export type SceneCardData = { id: string; name: string; text: string; image: "map" | "" };

export function parseSceneCard(raw: unknown): SceneCardData | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { id, name, text, image } = raw as Record<string, unknown>;
  if (typeof id !== "string" || !id || typeof name !== "string" || !name) return null;
  return {
    id,
    name,
    text: typeof text === "string" ? text.trim() : "",
    image: image === "map" ? "map" : "",
  };
}
