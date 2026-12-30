import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Lock, Radio, Sprout } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { appSettingsQuery } from "@/lib/difficulty";
import { hasPerk, hasTree, perkBlock, PERK_BRANCHES, PERKS, type Perk } from "@/lib/fungus-tree";
import {
  NETWORK_KEY,
  NETWORK_MAX,
  sendThought,
  sleepPerk,
  wakePerk,
} from "@/lib/fungus-tree-actions";
import { isFungusFree } from "@/lib/infection";
import { charactersQuery, sheetQueryKey, type Character } from "@/lib/rpg-queries";
import { cn } from "@/lib/utils";
import { fungusUnlocked } from "@/lib/weapon-mods";

const pointsText = (n: number) => (n === 1 ? "1 ponto" : `${n} pontos`);

/** Um toque por vez: o segundo só vale depois que o banco respondeu. */
function useOneAtATime() {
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

/** Ficha: pontos de nível trocados por melhorias. Escondida até o mestre liberar o fungo. */
export function FungusTree({ character, isMaster }: { character: Character; isMaster: boolean }) {
  const qc = useQueryClient();
  const { data: settings } = useQuery(appSettingsQuery);
  const { busy, run } = useOneAtATime();
  if (!hasTree(character)) return null;
  const unlocked = fungusUnlocked(settings);
  const owned = character.fungus_perks;
  if (!unlocked && owned.length === 0) return null;

  const change = (action: () => Promise<void>, done: string) =>
    run(async () => {
      try {
        await action();
        toast.success(done);
      } finally {
        await Promise.all(
          [sheetQueryKey(character.id), ["group"], ["characters"]].map((queryKey) =>
            qc.invalidateQueries({ queryKey }),
          ),
        );
      }
    });

  const card = (perk: Perk) => {
    const active = owned.includes(perk.key);
    const block = perkBlock(character, perk);
    return (
      <li
        key={perk.key}
        className={cn(
          "flex flex-col gap-2 rounded-md border p-3",
          active ? "border-primary bg-primary/10" : "border-border",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold leading-tight">{perk.name}</p>
          <span
            className={cn(
              "shrink-0 text-sm font-semibold",
              active ? "flex items-center gap-1 text-primary" : "text-muted-foreground",
            )}
          >
            {active ? (
              <>
                <Check className="size-4" /> Desperta
              </>
            ) : (
              pointsText(perk.cost)
            )}
          </span>
        </div>
        <p className="text-sm">{perk.text}</p>
        <p className="flex-1 text-sm italic text-muted-foreground">{perk.flavor}</p>
        {active && isMaster && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              confirm(`Desfazer ${perk.name} e devolver ${pointsText(perk.cost)}?`) &&
              void change(
                () => sleepPerk(character.id, perk.key),
                `${perk.name} desfeita: ${pointsText(perk.cost)} de volta.`,
              )
            }
          >
            Desfazer
          </Button>
        )}
        {!active &&
          unlocked &&
          (block ? (
            <p className="flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground">
              <Lock className="size-4 shrink-0" /> {block[0]!.toUpperCase() + block.slice(1)}
            </p>
          ) : (
            <Button
              className="h-11"
              disabled={busy}
              onClick={() =>
                confirm(
                  `Despertar ${perk.name} gasta ${pointsText(perk.cost)}. Só o mestre desfaz. Despertar?`,
                ) && void change(() => wakePerk(character.id, perk.key), `${perk.name} despertou.`)
              }
            >
              <Sprout /> Despertar
            </Button>
          ))}
      </li>
    );
  };

  return (
    <section
      aria-label="Árvore do fungo"
      className="space-y-4 rounded-lg border border-border bg-card p-5 shadow-paint print:hidden"
    >
      <div>
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase">
          <Sprout className="size-5 text-primary" /> Árvore do fungo
        </h2>
        <p className="text-sm text-muted-foreground">
          {isFungusFree(character)
            ? "Corpo sem fungo: nada cria raiz aqui."
            : "Cada nível dá 1 ponto: para uma perícia ou para o fungo."}
        </p>
        {!isFungusFree(character) && (
          <p className="text-sm font-semibold text-primary">
            {(character.skill_points ?? 0) === 1
              ? "1 ponto disponível"
              : `${character.skill_points ?? 0} pontos disponíveis`}
          </p>
        )}
      </div>
      {(!isFungusFree(character) || (isMaster && owned.length > 0)) && (
        <div className="grid gap-4 md:grid-cols-3">
          {PERK_BRANCHES.map((branch) => (
            <div key={branch.key} className="space-y-2">
              <h3 className="label-caps text-primary">{branch.name}</h3>
              <ul className="space-y-2">
                {PERKS.filter((p) => p.branch === branch.key).map(card)}
              </ul>
            </div>
          ))}
        </div>
      )}
      <NetworkButton character={character} />
    </section>
  );
}

/** Telepatia: quem despertou a Rede de Esporos fala com qualquer aliado que tenha fungo. */
export function NetworkButton({ character }: { character: Character }) {
  const { data: characters = [] } = useQuery(charactersQuery);
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [text, setText] = useState("");
  const { busy, run } = useOneAtATime();
  if (!hasPerk(character, "rede") || character.died_at) return null;
  const minds = characters.filter((c) => c.id !== character.id && !c.died_at && !isFungusFree(c));
  const target = minds.find((c) => c.id === to) ?? (minds.length === 1 ? minds[0] : undefined);
  const send = () =>
    target &&
    void run(async () => {
      await sendThought(character.name, target.id, text.trim());
      toast.success(`O pensamento chegou a ${target.name}.`);
      setText("");
      setOpen(false);
    });
  return (
    <>
      <Button variant="outline" className="h-11 w-full sm:w-auto" onClick={() => setOpen(true)}>
        <Radio /> Rede de Esporos
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rede de Esporos</DialogTitle>
            <DialogDescription>
              Só quem recebe ouve. Corpos sem fungo ficam fora da rede.
            </DialogDescription>
          </DialogHeader>
          {minds.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma outra mente na rede.</p>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <div className="flex flex-wrap gap-2" role="group" aria-label="Destino">
                {minds.map((c) => (
                  <Button
                    key={c.id}
                    type="button"
                    className="h-auto min-h-11 max-w-full whitespace-normal [overflow-wrap:anywhere]"
                    variant={target?.id === c.id ? "default" : "outline"}
                    aria-pressed={target?.id === c.id}
                    onClick={() => setTo(c.id)}
                  >
                    {c.name}
                  </Button>
                ))}
              </div>
              <Textarea
                aria-label="Pensamento"
                placeholder="O pensamento…"
                value={text}
                maxLength={NETWORK_MAX}
                onChange={(e) => setText(e.target.value)}
              />
              <Button
                type="submit"
                className="h-11 w-full"
                disabled={busy || !target || !text.trim()}
              >
                Transmitir
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Mestre: o que passou pela rede, já que ela não aparece no registro da mesa. */
export function NetworkLog() {
  const { data: characters = [] } = useQuery(charactersQuery);
  const { data: thoughts = [] } = useQuery({
    queryKey: ["sanity_whispers", NETWORK_KEY],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sanity_whispers")
        .select("*")
        .eq("skill_key", NETWORK_KEY)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });
  if (thoughts.length === 0) return null;
  return (
    <details className="w-full">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-primary">
        Últimos pensamentos na rede ({thoughts.length})
      </summary>
      <ul className="space-y-1 pb-1">
        {thoughts.map((t) => (
          <li key={t.id} className="[overflow-wrap:anywhere]">
            <b>
              {t.skill_name} → {characters.find((c) => c.id === t.character_id)?.name ?? "?"}:
            </b>{" "}
            {t.message}
          </li>
        ))}
      </ul>
    </details>
  );
}
