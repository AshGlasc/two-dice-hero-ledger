// Modo Sessão: só do mestre, só neste aparelho. Esconde o que é preparo (marcado com `data-prep`).
import { useSyncExternalStore } from "react";

const KEY = "eco_caidos_session_mode";
const listeners = new Set<() => void>();

const read = () => typeof window !== "undefined" && localStorage.getItem(KEY) === "1";

export function setSessionMode(on: boolean) {
  localStorage.setItem(KEY, on ? "1" : "0");
  listeners.forEach((listener) => listener());
}

export const useSessionMode = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => false,
  );
