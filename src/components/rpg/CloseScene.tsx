import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { infectionStage } from "@/lib/infection";
import { combatQuery, type Character, type GroupData } from "@/lib/rpg-queries";
import { sanityMaxOf, sanityOf } from "@/lib/sanity";
import { ALL_SKILLS } from "@/lib/skills";
import { applyXp, sumParts, XP_RULES, xpParts, type XpPart } from "@/lib/xp";
import { closeScene, openXpQuery, sceneClosesQuery } from "@/lib/xp-actions";

const skillName = (key: string) => ALL_SKILLS.find((s) => s.key === key)?.name;

const DRAFT_KEY = "xp_close_draft";

/** Ajustes do mestre ainda não confirmados. `since` é o encerramento anterior: depois de outro, não valem. */
type Draft = { since: string; values: Record<string, number> };

function readDraft(): Draft {
  try {
    const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as Draft | null;
    if (raw && typeof raw.since === "string" && raw.values) return raw;
  } catch {
    // Sem armazenamento ou rascunho estragado: começa vazio.
  }
  return { since: "", values: {} };
}

function writeDraft(draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Sem armazenamento, o ajuste vale só enquanto o resumo está aberto.
  }
}

const NEED: Record<string, [string, string]> = {
  amarelo: ["Faminto", "Com sede"],
  vermelho: ["Desnutrido", "Desidratado"],
};

/** Botão do mestre: resumo da cena de todos, ajuste e entrega do XP. */
export function CloseSceneButton({ group }: { group: GroupData }) {
  const { data } = useQuery(sceneClosesQuery);
  const [open, setOpen] = useState(false);
  if (!data?.available) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-12 w-full">
          <Flag /> Encerrar cena
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto [overflow-wrap:anywhere]">
        <DialogHeader>
          <DialogTitle>Encerrar cena</DialogTitle>
          <DialogDescription>
            Conferir o XP de cada um. Nada vale antes da confirmação.
          </DialogDescription>
        </DialogHeader>
        {open && <Summary group={group} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Summary({ group, onDone }: { group: GroupData; onDone: () => void }) {
  const qc = useQueryClient();
  // Lido na hora de abrir: o que chegar depois fica para a próxima cena.
  const closes = useQuery({ ...sceneClosesQuery, staleTime: 0 });
  const events = useQuery({ ...openXpQuery, staleTime: 0 });
  const combat = useQuery(combatQuery);
  const [draft, setDraft] = useState(readDraft);

  const ready = closes.isFetchedAfterMount && events.isFetchedAfterMount;
  // Número da cena que este resumo encerra, fixado na abertura: se outra tela encerrar, não vale mais.
  const opened = useRef<number | null>(null);
  const current = (closes.data?.closes[0]?.id ?? 0) + 1;
  if (ready) opened.current ??= current;
  const alive = group.characters.filter((c) => !c.died_at);
  const since = closes.data?.closes[0]?.created_at;

  const extra = draft.since === (since ?? "") ? draft.values : {};
  const setBonus = (id: string, value: number) => {
    const next = { since: since ?? "", values: { ...extra, [id]: value } };
    writeDraft(next);
    setDraft(next);
  };

  const rows = alive.map((c) => {
    const parts: XpPart[] = xpParts(
      (events.data ?? []).filter((e) => e.character_id === c.id),
      skillName,
    );
    const earned = sumParts(parts);
    // O desconto para no zero: a linha do ajuste sempre bate com o total.
    const bonus = Math.max(-earned, extra[c.id] ?? 0);
    return { c, parts, earned, bonus, total: earned + bonus };
  });
  const nothing = rows.every((r) => r.total === 0);

  const confirm = useMutation({
    mutationFn: async () => {
      await closeScene(
        opened.current!,
        (events.data ?? []).map((e) => e.id),
        rows.map(({ c, parts, bonus, total }) => ({
          character_id: c.id,
          xp: total,
          parts: bonus ? [...parts, { label: "Ajuste do mestre", xp: bonus }] : parts,
        })),
      );
    },
    onSuccess: () => {
      writeDraft(null);
      toast.success("Cena encerrada. XP entregue.");
      void import("@/lib/discord-webhook")
        .then((d) =>
          d.postSceneEndToDiscord(
            rows.map(({ c, total }) => ({
              name: c.name,
              xp: total,
              level_from: c.level ?? 1,
              level_to: applyXp(c.level ?? 1, c.xp ?? 0, total).level,
            })),
          ),
        )
        .catch((error: unknown) => console.error("Discord:", error));
      onDone();
    },
    onError: (error: Error) => toast.error(`A cena não foi encerrada: ${error.message}`),
    onSettled: () =>
      Promise.all(
        [["xp"], ["group"], ["characters"], ["sheet"], ["combat_group"]].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      ),
  });

  if (!ready)
    return <p className="text-sm text-muted-foreground">Somando a cena...</p>;
  if (closes.isError || events.isError)
    return <p className="text-sm text-destructive">O resumo não carregou. Fechar e abrir de novo.</p>;

  if (opened.current !== current && !confirm.isPending && !confirm.isSuccess)
    return <p className="text-sm">Cena já encerrada em outra tela. Fechar para continuar.</p>;

  const status = (c: Character) => {
    const fighter = combat.data?.combatants.find((x) => x.character_id === c.id);
    const items = since
      ? group.backpack.filter((i) => i.character_id === c.id && i.created_at > since)
      : [];
    return {
      line: [
        fighter ? `PV ${fighter.hp_current ?? 0}/${fighter.hp_max ?? 0}` : null,
        `Sanidade ${sanityOf(c)}/${sanityMaxOf(c)}`,
        NEED[c.hunger_state ?? ""]?.[0] ?? "Alimentado",
        NEED[c.thirst_state ?? ""]?.[1] ?? "Hidratado",
        infectionStage(c) ? `Infecção: ${infectionStage(c)!.name}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      items: items.map((i) => i.name).join(", "),
    };
  };

  return (
    <div className="space-y-3">
      {rows.map(({ c, parts, earned, bonus, total }) => {
        const after = applyXp(c.level ?? 1, c.xp ?? 0, total);
        const info = status(c);
        return (
          <section key={c.id} className="space-y-2 rounded-lg border border-border p-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-bold uppercase">{c.name}</h3>
              <span className="shrink-0 font-display text-xl font-bold text-primary">
                +{total} XP
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{info.line}</p>
            {info.items && <p className="text-xs">Itens novos: {info.items}</p>}
            {parts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nada anotado nesta cena. Rende XP: inimigo derrubado, pista, perícia usada, ação
                marcante e segredo cumprido.
              </p>
            ) : (
              <ul className="space-y-0.5 text-sm">
                {parts.map((p) => (
                  <li key={p.label} className="flex justify-between gap-3">
                    <span>{p.label}</span>
                    <span className="shrink-0">+{p.xp}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex items-center gap-2">
              <label className="flex flex-1 items-center gap-2 text-sm">
                Ajuste do mestre
                <Input
                  type="number"
                  step={5}
                  className="h-11 w-24"
                  value={bonus || ""}
                  placeholder="0"
                  min={-earned}
                  onChange={(e) =>
                    setBonus(c.id, Math.max(-earned, Math.trunc(Number(e.target.value)) || 0))
                  }
                />
              </label>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setBonus(c.id, bonus + XP_RULES.values.action)}
              >
                +{XP_RULES.values.action} boa ação
              </Button>
            </div>
            <p className={after.gained ? "font-semibold text-primary" : "text-xs text-muted-foreground"}>
              {after.gained
                ? `Sobe do nível ${c.level ?? 1} para o ${after.level}!`
                : `Nível ${after.level}, ${after.xp} XP no nível`}
            </p>
          </section>
        );
      })}
      {nothing && (
        <p className="text-sm text-muted-foreground">Sem XP para entregar: todos em zero.</p>
      )}
      <Button
        className="h-12 w-full"
        disabled={confirm.isPending || nothing}
        onClick={() => confirm.mutate()}
      >
        Confirmar e entregar XP
      </Button>
    </div>
  );
}
