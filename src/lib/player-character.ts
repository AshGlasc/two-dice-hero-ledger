import { useSyncExternalStore } from "react";

import type { Character } from "@/lib/rpg-queries";

const STORAGE_KEY = "eco_caidos_player_character_id";
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Personagem deste aparelho, seguro para a primeira renderização (sem erro de hidratação). */
export function usePlayerCharacterId(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getPlayerCharacterId,
    () => null,
  );
}

/** Retorna o ID do personagem criado pelo jogador neste navegador, se houver. */
export function getPlayerCharacterId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(STORAGE_KEY);
}

/** Registra que o jogador deste navegador é dono deste personagem. */
export function setPlayerCharacterId(id: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, id);
  notify();
}

/** Limpa a referência de personagem local quando a ficha for apagada. */
export function clearPlayerCharacterId(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
  notify();
}

/**
 * Checa se o usuário atual pode criar um novo personagem.
 * O mestre não possui restrição.
 * O jogador só pode ter 1 personagem por vez.
 */
export function checkCanCreateCharacter(
  characters: Character[],
  isMaster: boolean,
): { allowed: boolean; existingCharacter?: Character } {
  if (isMaster) {
    return { allowed: true };
  }

  const myId = getPlayerCharacterId();
  if (!myId) {
    return { allowed: true };
  }

  const existing = characters.find((c) => c.id === myId);
  // Morte permanente libera um personagem novo.
  if (existing?.died_at) return { allowed: true };
  if (existing) {
    return { allowed: false, existingCharacter: existing };
  }

  // Ficha fora da lista: apagada, ou recém-criada e ainda não lida. Libera a criação sem esquecer
  // de quem é o aparelho: limpar aqui expulsava o jogador da ficha que ele acabou de criar.
  return { allowed: true };
}
