import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { sheetQueryKey } from "@/lib/rpg-queries";

/** Um toque por vez: o segundo só vale depois que o banco respondeu. */
export function useOneAtATime() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<void>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    try {
      await action();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gravar.");
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, run };
}

/** Muda a ficha no banco, avisa o resultado e recarrega o que depende dela. */
export function useSheetChange(characterId: string) {
  const qc = useQueryClient();
  const { busy, run } = useOneAtATime();
  /** `done` pode sair do resultado da ação. */
  const change = <T>(action: () => Promise<T>, done: string | ((result: T) => string)) =>
    run(async () => {
      try {
        const result = await action();
        toast.success(typeof done === "string" ? done : done(result));
      } finally {
        await Promise.all(
          [sheetQueryKey(characterId), ["group"], ["combat_group"], ["characters"]].map(
            (queryKey) => qc.invalidateQueries({ queryKey }),
          ),
        );
      }
    });
  return { busy, change };
}
