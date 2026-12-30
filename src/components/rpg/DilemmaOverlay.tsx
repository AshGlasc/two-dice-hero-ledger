import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, Scale } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { DilemmaResultList } from "@/components/rpg/DilemmaResultList";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { skillValueFor } from "@/lib/combat";
import {
  answerDilemma,
  deliverDilemmaItem,
  dilemmaVotesQuery,
  isForCharacter,
  masterDilemmasQuery,
  parseOptions,
  parseResult,
  playerDilemmasQuery,
  type DilemmaVote,
  type PlayerDilemma,
} from "@/lib/dilemmas";
import { usePlayerCharacterId } from "@/lib/player-character";
import { combatGroupQuery, groupQuery } from "@/lib/rpg-queries";
import { ALL_SKILLS } from "@/lib/skills";
import { cn } from "@/lib/utils";

const SEEN_KEY = "eco_dilemas_vistos";
const readSeen = (): string[] => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
/** Resultado antigo (ou visto em outro aparelho) fica só no Rastro da ficha. */
const RECENT_MS = 12 * 60 * 60 * 1000;

export function DilemmaOverlay() {
  const { isMaster, isLoading } = useMasterAuth();
  const characterId = usePlayerCharacterId();
  if (isLoading) return null;
  if (isMaster) return <MasterNotice />;
  return characterId ? <PlayerDilemmas key={characterId} characterId={characterId} /> : null;
}

/** Avisa o mestre, em qualquer tela, quando um jogador decide. */
function MasterNotice() {
  const { data: dilemmas } = useQuery(masterDilemmasQuery);
  const { data: votes } = useQuery(dilemmaVotesQuery);
  const { data: group } = useQuery(groupQuery);
  const known = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    if (!dilemmas || !votes || !group) return;
    const before = known.current;
    known.current = new Map(votes.map((v) => [`${v.dilemma_id}|${v.character_id}`, v.option_id]));
    if (!before) return;
    for (const [key, option] of known.current) {
      if (before.get(key) === option) continue;
      const [dilemmaId, who] = key.split("|");
      const dilemma = dilemmas.find((d) => d.id === dilemmaId);
      const text = parseOptions(dilemma?.options).find((o) => o.id === option)?.text;
      const name = group.characters.find((c) => c.id === who)?.name ?? "Alguém";
      if (text) toast(`${name} ${dilemma?.character_id ? "escolheu" : "votou em"}: ${text}`);
    }
  }, [dilemmas, votes, group]);
  return null;
}

function PlayerDilemmas({ characterId }: { characterId: string }) {
  const { data: dilemmas = [] } = useQuery(playerDilemmasQuery);
  const { data: votes = [] } = useQuery(dilemmaVotesQuery);
  const [seen, setSeen] = useState(readSeen);
  // Decisões que o jogador fechou para pensar; o botão no canto traz de volta.
  const [later, setLater] = useState<string[]>([]);
  const [reopened, setReopened] = useState<string | null>(null);

  const myVote = (id: string) =>
    votes.find((v) => v.dilemma_id === id && v.character_id === characterId);
  const mine = dilemmas.filter((d) => isForCharacter(d, characterId));
  const open = mine.filter((d) => d.status === "open").reverse();
  const result = mine.find(
    (d) =>
      d.status === "resolved" &&
      !seen.includes(d.id) &&
      !!myVote(d.id) &&
      Date.now() - new Date(d.resolved_at ?? 0).getTime() < RECENT_MS,
  );

  if (result) {
    const outcome = parseResult(result.result);
    const close = () => {
      const next = [...seen, result.id].slice(-200);
      setSeen(next);
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(next));
      } catch {
        /* sem espaço: o aviso pode voltar uma vez */
      }
    };
    return (
      <Dialog open onOpenChange={(value) => !value && close()}>
        <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{result.character_id ? "Está feito" : "O grupo decidiu"}</DialogTitle>
            <DialogDescription>{outcome?.text}</DialogDescription>
          </DialogHeader>
          {outcome && (
            <DilemmaResultList
              result={outcome}
              shared={result.character_id === null}
              itemStatus={result.item_status}
              vote={parseOptions(result.options).find((o) => o.id === myVote(result.id)?.option_id)}
            />
          )}
          <DialogFooter>
            <Button onClick={close}>Continuar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  const current =
    open.find((d) => d.id === reopened) ?? open.find((d) => !myVote(d.id) && !later.includes(d.id));
  if (current)
    return (
      <DecisionDialog
        key={current.id}
        dilemma={current}
        characterId={characterId}
        vote={myVote(current.id)}
        onClose={() => {
          setReopened(null);
          setLater((list) => [...list, current.id]);
        }}
      />
    );
  const waiting = open.find((d) => !myVote(d.id)) ?? open[0];
  if (!waiting) return null;
  return (
    <Button
      size="sm"
      variant={myVote(waiting.id) ? "outline" : "default"}
      className="fixed bottom-20 right-3 z-40 md:bottom-4"
      onClick={() => setReopened(waiting.id)}
    >
      <Scale /> {myVote(waiting.id) ? "Votação aberta" : "Decisão esperando"}
    </Button>
  );
}

function DecisionDialog({
  dilemma,
  characterId,
  vote,
  onClose,
}: {
  dilemma: PlayerDilemma;
  characterId: string;
  vote: DilemmaVote | undefined;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const options = parseOptions(dilemma.options);
  const { data: group } = useQuery({
    ...combatGroupQuery,
    enabled: options.some((o) => o.skill_key),
  });
  const [picked, setPicked] = useState<string | null>(vote?.option_id ?? null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const table = dilemma.character_id === null;

  const confirm = async () => {
    if (!picked || sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      await answerDilemma(dilemma.id, characterId, picked);
      if (!table)
        await deliverDilemmaItem(dilemma.id).catch((error: Error) => {
          console.error("Falha ao entregar o item da decisão.", error);
          toast.error("O item não chegou. O mestre pode entregar de novo.");
        });
      else toast.success("Voto registrado. Troca livre até o fim da votação.");
      onClose();
    } catch (error) {
      toast.error(`Não deu para decidir: ${(error as Error).message}`);
    } finally {
      sending.current = false;
      setBusy(false);
      void qc.invalidateQueries({ queryKey: ["dilemmas"] });
      void qc.invalidateQueries({ queryKey: ["dilemma_votes"] });
      void qc.invalidateQueries({ queryKey: ["sheet", characterId] });
      void qc.invalidateQueries({ queryKey: ["characters"] });
    }
  };

  return (
    <Dialog open onOpenChange={(value) => !value && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{table ? "O grupo precisa decidir" : "Hora de decidir"}</DialogTitle>
          <DialogDescription className="whitespace-pre-wrap text-base text-foreground">
            {dilemma.situation}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2" role="group" aria-label="Opções">
          {options.map((o) => {
            const value = o.skill_key && group ? skillValueFor(group, characterId, o.skill_key) : 0;
            const locked = !!o.skill_key && (!group || value < o.skill_min);
            const skill = ALL_SKILLS.find((s) => s.key === o.skill_key)?.name;
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={picked === o.id}
                disabled={locked || busy}
                onClick={() => setPicked(o.id)}
                className={cn(
                  "w-full rounded-md border border-border bg-muted/30 p-3 text-left transition-colors",
                  locked ? "opacity-60" : "hover:border-primary",
                  picked === o.id && "border-primary bg-primary/15",
                )}
              >
                {skill && (
                  <span
                    className={cn(
                      "mb-1 flex items-center gap-1 text-sm font-semibold",
                      locked ? "text-muted-foreground" : "text-primary",
                    )}
                  >
                    {locked && <Lock className="size-3.5" />}
                    {skill} {o.skill_min}
                    {locked && group && ` (atual: ${value})`}
                  </span>
                )}
                {o.text}
              </button>
            );
          })}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            {vote ? "Fechar" : "Pensar mais"}
          </Button>
          <Button disabled={!picked || busy || picked === vote?.option_id} onClick={() => void confirm()}>
            {table ? (vote ? "Trocar voto" : "Votar") : "Decidir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
