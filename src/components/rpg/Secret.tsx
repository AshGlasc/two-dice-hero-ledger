import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Lock } from "lucide-react";
import { toast } from "sonner";

import { InlineField } from "@/components/rpg/InlineField";
import { Button } from "@/components/ui/button";
import { markSecret, saveSecret, secretQuery } from "@/lib/secrets";

/** Na ficha do próprio personagem: o objetivo que só ele conhece. */
export function SheetSecret({ characterId }: { characterId: string }) {
  const { data } = useQuery(secretQuery(characterId));
  const secret = data?.secret;
  if (!secret?.body) return null;
  return (
    <section className="mb-6 rounded-lg border border-primary/50 bg-primary/5 p-4 print:hidden">
      <p className="label-caps mb-1 flex items-center gap-2 text-primary">
        <Lock className="size-3.5" /> Segredo
        {secret.done && (
          <span className="ml-auto flex items-center gap-1 text-success">
            <Check className="size-3.5" /> Cumprido
          </span>
        )}
      </p>
      <p className="whitespace-pre-wrap text-sm italic [overflow-wrap:anywhere]">{secret.body}</p>
    </section>
  );
}

/** Cartão do mestre: escreve o segredo e marca quando for cumprido. */
export function MasterSecret({ characterId }: { characterId: string }) {
  const qc = useQueryClient();
  const { data } = useQuery(secretQuery(characterId));
  const run = useMutation({
    mutationFn: (action: () => Promise<void>) => action(),
    onError: () => toast.error("O segredo não foi guardado."),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["character_secrets", characterId] }),
  });
  if (!data?.available) return null;
  const secret = data.secret;
  return (
    <div className="mb-3 space-y-2 rounded border border-border/70 p-2.5">
      <p className="label-caps flex items-center gap-2 text-primary">
        <Lock className="size-3.5" /> Segredo
      </p>
      <InlineField
        multiline
        label="Segredo do personagem"
        value={secret?.body ?? ""}
        placeholder="Objetivo escondido. Só este personagem vê."
        onSave={(body) =>
          run.mutate(async () => {
            await saveSecret(characterId, body);
            toast.success("Segredo guardado.");
          })
        }
      />
      {secret?.body && (
        <Button
          type="button"
          variant={secret.done ? "secondary" : "outline"}
          className="min-h-11 w-full"
          disabled={run.isPending}
          onClick={() => run.mutate(() => markSecret(characterId, !secret.done))}
        >
          <Check /> {secret.done ? "Cumprido (reabrir)" : "Marcar cumprido"}
        </Button>
      )}
    </div>
  );
}
