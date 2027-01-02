import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { useMasterAuth } from "@/context/MasterAuthContext";
import { parseDowned } from "@/lib/downed";
import { combatQuery } from "@/lib/rpg-queries";

/**
 * Avisa o Discord quando um personagem cai. Só o aparelho do mestre envia, em qualquer tela: assim
 * cada queda sai uma vez, venha de onde vier o golpe.
 */
export function FallWatcher() {
  const { isMaster } = useMasterAuth();
  const { data } = useQuery({ ...combatQuery, enabled: isMaster });
  const standing = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!isMaster || !data) {
      standing.current = null;
      return;
    }
    const fallen = data.combatants.filter(
      (x) => x.kind === "character" && (x.hp_current ?? 0) <= 0,
    );
    const before = standing.current;
    standing.current = new Set(fallen.map((x) => x.id));
    // A primeira leitura só anota: quem já estava no chão não é notícia.
    if (!before) return;
    for (const x of fallen) {
      if (before.has(x.id) || parseDowned(x.downed)?.dead) continue;
      // Duas abas do mestre no mesmo aparelho: só uma avisa.
      const key = `fall:${x.id}:${parseDowned(x.downed)?.until ?? ""}`;
      try {
        if (Date.now() - Number(localStorage.getItem(key)) < 60_000) continue;
        localStorage.setItem(key, String(Date.now()));
      } catch {
        // Sem armazenamento: avisa assim mesmo.
      }
      void import("@/lib/discord-webhook")
        .then((d) => d.postFallToDiscord(x.name))
        .catch((error: unknown) => console.error("Discord:", error));
    }
  }, [data, isMaster]);

  return null;
}
