import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Scale, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  closeDilemma,
  deliverDilemmaItem,
  dilemmaProblem,
  dilemmaVotesQuery,
  EMPTY_OUTCOME,
  masterDilemmasQuery,
  MAX_OPTIONS,
  parseOptions,
  parseOutcome,
  parseResult,
  saveDilemma,
  tallyVotes,
  type Dilemma,
  type DilemmaOption,
  type DilemmaOutcome,
  type DilemmaVote,
} from "@/lib/dilemmas";
import { appSettingsQuery } from "@/lib/difficulty";
import { formatMoney } from "@/lib/phone";
import { catalogQuery } from "@/lib/rpg-queries";
import { canDeliver, fungusUnlocked } from "@/lib/weapon-mods";
import { asSide, hasSides, sideInfo, SIDES } from "@/lib/sides";
import { ATTRIBUTES, ALL_SKILLS } from "@/lib/skills";
import { SideTag } from "@/components/rpg/Sides";

type Person = { id: string; name: string };
const FIELD = "h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm";


/** Mestre: criar dilemas, acompanhar votos e lembrar dos preços a cobrar. */
export function DilemmaSection({ characters }: { characters: Person[] }) {
  const qc = useQueryClient();
  const { data: dilemmas = [], error } = useQuery(masterDilemmasQuery);
  const { data: votes = [] } = useQuery(dilemmaVotesQuery);
  const [editing, setEditing] = useState<Dilemma | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const nameOf = (id: string | null) =>
    id ? (characters.find((c) => c.id === id)?.name ?? "Personagem apagado") : "A mesa toda";

  const run = async (what: () => Promise<unknown>, done: string) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await what();
      toast.success(done);
    } catch (cause) {
      toast.error(`Não deu certo: ${(cause as Error).message}`);
    } finally {
      running.current = false;
      setBusy(false);
      void qc.invalidateQueries({ queryKey: ["dilemmas"] });
      void qc.invalidateQueries({ queryKey: ["dilemma_votes"] });
    }
  };
  const change = async (id: string, patch: { status?: string; price_done?: boolean; item_status?: string }) => {
    const { error: failed } = await supabase.from("dilemmas").update(patch).eq("id", id);
    if (failed) throw new Error(failed.message);
  };
  const remove = (d: Dilemma) => {
    if (!window.confirm("Apagar este dilema? Quem ainda não respondeu deixa de ver.")) return;
    void run(async () => {
      const { error: failed } = await supabase.from("dilemmas").delete().eq("id", d.id);
      if (failed) throw new Error(failed.message);
    }, "Dilema apagado.");
  };

  const open = dilemmas.filter((d) => d.status === "open");
  const drafts = dilemmas.filter((d) => d.status === "draft");
  const resolved = dilemmas.filter((d) => d.status === "resolved");
  const priceOf = (d: Dilemma) => parseOutcome(d.outcomes, d.chosen_option ?? "").price.trim();
  const due = resolved.filter((d) => (priceOf(d) && !d.price_done) || d.item_status === "pending");
  const past = resolved.filter((d) => !due.includes(d));

  return (
    <section className="space-y-4 [overflow-wrap:anywhere] rounded-lg border border-border bg-card p-5 shadow-paint">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold uppercase">
            <Scale className="size-5 text-primary" /> Dilemas
          </h2>
          <p className="text-sm text-muted-foreground">
            Uma escolha difícil rende algo na hora e cobra um preço depois.
          </p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus /> Novo dilema
        </Button>
      </div>

      {error && (
        <p className="text-sm text-destructive">
          Não foi possível ler os dilemas. O banco talvez ainda não tenha sido atualizado.
        </p>
      )}

      {open.map((d) => (
        <OpenDilemma
          key={d.id}
          dilemma={d}
          votes={votes.filter((v) => v.dilemma_id === d.id)}
          characters={characters}
          who={nameOf(d.character_id)}
          busy={busy}
          onRemove={() => remove(d)}
          onCloseVote={(option, itemTo) =>
            void run(async () => {
              await closeDilemma(d.id, option, itemTo);
              await deliverDilemmaItem(d.id).catch((cause: Error) => {
                throw new Error(`votação encerrada, mas o item não foi entregue. ${cause.message}`);
              });
            }, "Votação encerrada e recompensas entregues.")
          }
        />
      ))}

      {due.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold">Para cobrar depois</h3>
          <ul className="space-y-2">
            {due.map((d) => (
              <li key={d.id} className="rounded-md border border-warning/50 bg-warning/10 p-3 text-sm">
                <p className="text-muted-foreground">
                  {nameOf(d.character_id)}: {parseResult(d.result)?.text}
                </p>
                {priceOf(d) && !d.price_done && (
                  <p className="mt-1 whitespace-pre-wrap font-semibold">{priceOf(d)}</p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  {priceOf(d) && !d.price_done && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void run(() => change(d.id, { price_done: true }), "Preço cobrado.")}
                    >
                      Já cobrei
                    </Button>
                  )}
                  {d.item_status === "pending" && (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          () => deliverDilemmaItem(d.id),
                          `Item entregue para ${nameOf(d.item_to)}.`,
                        )
                      }
                    >
                      Entregar {parseResult(d.result)?.item ?? "item"} de novo
                    </Button>
                  )}
                  {d.item_status === "pending" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() =>
                        void run(() => change(d.id, { item_status: "dismissed" }), "Item dispensado.")
                      }
                    >
                      Não entregar
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {drafts.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-bold">Guardados</h3>
          <ul className="space-y-2">
            {drafts.map((d) => (
              <li key={d.id} className="rounded-md border border-border p-3 text-sm">
                <p className="text-muted-foreground">Para {d.character_id ? nameOf(d.character_id) : "a mesa toda"}</p>
                <p className="line-clamp-2">{d.situation}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => void run(() => change(d.id, { status: "open" }), "Dilema enviado.")}
                  >
                    Enviar agora
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing(d)}>
                    Editar
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => remove(d)}>
                    Apagar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {past.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold">
            Decisões passadas ({past.length})
          </summary>
          <ul className="mt-2 divide-y divide-border text-sm">
            {past.map((d) => (
              <li key={d.id} className="py-2">
                <p className="line-clamp-2 text-muted-foreground">{d.situation}</p>
                <p>
                  <span className="font-semibold">{nameOf(d.character_id)}:</span>{" "}
                  {parseResult(d.result)?.text}
                </p>
                <SideTag side={parseOutcome(d.outcomes, d.chosen_option ?? "").side} />
                {priceOf(d) && <p className="text-muted-foreground">Preço cobrado: {priceOf(d)}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {editing && (
        <DilemmaEditor
          key={editing === "new" ? "new" : editing.id}
          draft={editing === "new" ? null : editing}
          characters={characters}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void qc.invalidateQueries({ queryKey: ["dilemmas"] });
          }}
        />
      )}
    </section>
  );
}

function OpenDilemma({
  dilemma,
  votes,
  characters,
  who,
  busy,
  onRemove,
  onCloseVote,
}: {
  dilemma: Dilemma;
  votes: DilemmaVote[];
  characters: Person[];
  who: string;
  busy: boolean;
  onRemove: () => void;
  onCloseVote: (option: string, itemTo: string | null) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [itemTo, setItemTo] = useState("");
  const table = dilemma.character_id === null;
  const { counts, leaders } = tallyVotes(votes);
  // Empate: o mestre desempata tocando na opção.
  const chosen = picked && counts[picked] ? picked : leaders.length === 1 ? leaders[0]! : null;
  const hasItem = !!chosen && !!parseOutcome(dilemma.outcomes, chosen).item_id;
  const voters = characters.filter((c) => votes.some((v) => v.character_id === c.id));
  const receiver = voters.find((c) => c.id === itemTo) ?? voters[0];

  return (
    <div className="space-y-3 rounded-md border border-primary/60 bg-primary/5 p-3">
      <p className="text-sm font-semibold text-primary">
        {table ? `Votação aberta: ${votes.length} de ${characters.length} votaram` : `Esperando ${who}`}
      </p>
      <p className="whitespace-pre-wrap text-sm">{dilemma.situation}</p>
      <ul className="space-y-1.5">
        {parseOptions(dilemma.options).map((o) => {
          const names = characters
            .filter((c) => votes.some((v) => v.character_id === c.id && v.option_id === o.id))
            .map((c) => c.name);
          return (
            <li key={o.id}>
              <button
                type="button"
                disabled={!table || !counts[o.id]}
                aria-pressed={table ? chosen === o.id : undefined}
                onClick={() => setPicked(o.id)}
                className={`w-full rounded-md border p-2 text-left text-sm ${chosen === o.id ? "border-primary bg-primary/15" : "border-border"}`}
              >
                {o.text}{" "}
                <SideTag side={parseOutcome(dilemma.outcomes, o.id).side} />
                {names.length > 0 && (
                  <span className="block font-semibold text-primary">{names.join(", ")}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {table && hasItem && (
          <label className="flex items-center gap-2 text-sm">
            Item para
            <select
              className="h-9 rounded-md border border-border bg-background px-2 text-sm"
              value={receiver?.id ?? ""}
              onChange={(e) => setItemTo(e.target.value)}
            >
              {voters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {table && (
          <Button
            size="sm"
            disabled={busy || !chosen}
            onClick={() => chosen && onCloseVote(chosen, hasItem ? (receiver?.id ?? null) : null)}
          >
            Encerrar votação
          </Button>
        )}
        <Button size="sm" variant="ghost" disabled={busy} onClick={onRemove}>
          Cancelar dilema
        </Button>
        {table && votes.length > 0 && !chosen && (
          <span className="text-sm text-muted-foreground">Empate: a decisão é do mestre.</span>
        )}
      </div>
    </div>
  );
}

const newOption = (): DilemmaOption => ({
  id: crypto.randomUUID(),
  text: "",
  skill_key: null,
  skill_min: 5,
});

function DilemmaEditor({
  draft,
  characters,
  onClose,
  onSaved,
}: {
  draft: Dilemma | null;
  characters: Person[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { data: catalog = [] } = useQuery(catalogQuery);
  const { data: settings } = useQuery(appSettingsQuery);
  /** Peça trancada fica de fora, menos a que este dilema já promete. */
  const itemsFor = (chosen: string) =>
    catalog.filter((item) => item.id === chosen || canDeliver(item, fungusUnlocked(settings)));
  const [situation, setSituation] = useState(draft?.situation ?? "");
  const [characterId, setCharacterId] = useState(draft?.character_id ?? "");
  const [options, setOptions] = useState<DilemmaOption[]>(() =>
    draft ? parseOptions(draft.options) : [newOption(), newOption()],
  );
  const [outcomes, setOutcomes] = useState<Record<string, DilemmaOutcome>>(() =>
    Object.fromEntries(options.map((o) => [o.id, draft ? parseOutcome(draft.outcomes, o.id) : EMPTY_OUTCOME])),
  );
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);
  const setOption = (id: string, patch: Partial<DilemmaOption>) =>
    setOptions((list) => list.map((o) => (o.id === id ? { ...o, ...patch } : o)));
  const outcomeOf = (id: string) => outcomes[id] ?? EMPTY_OUTCOME;
  const setOutcome = (id: string, patch: Partial<DilemmaOutcome>) =>
    setOutcomes((all) => ({ ...all, [id]: { ...(all[id] ?? EMPTY_OUTCOME), ...patch } }));

  const written = JSON.stringify([situation, characterId, options, outcomes]);
  const [atStart] = useState(written);

  const save = async (send: boolean) => {
    const problem = dilemmaProblem(situation, options);
    if (problem) {
      toast.error(problem);
      return;
    }
    if (options.some((o) => outcomeOf(o.id).clue_body.trim() && !outcomeOf(o.id).clue_title.trim())) {
      toast.error("Falta o título da pista de Jejak.");
      return;
    }
    if (sending.current) return;
    sending.current = true;
    setSaving(true);
    try {
      await saveDilemma({
        situation,
        characterId: characterId || null,
        options: options.map((o) => ({ ...o, skill_min: Math.max(1, o.skill_min) })),
        outcomes: Object.fromEntries(options.map((o) => [o.id, outcomeOf(o.id)])),
        send,
        ...(draft ? { draftId: draft.id } : {}),
      });
      toast.success(send ? "Dilema enviado." : "Dilema guardado.");
      onSaved();
    } catch (error) {
      toast.error(`Não deu para salvar: ${(error as Error).message}`);
      sending.current = false;
      setSaving(false);
    }
  };

  /** Resumo do que está escondido em "Lado, recompensa e preço". */
  const summary = (o: DilemmaOutcome) =>
    [
      sideInfo(o.side) && `lado ${sideInfo(o.side)!.name.toLowerCase()}`,
      o.mark && "1 Marca",
      o.money > 0 && `Rp ${formatMoney(o.money)}`,
      o.item_id && (catalog.find((i) => i.id === o.item_id)?.name ?? "item"),
      o.secret.trim() && "segredo",
      o.clue_title.trim() && "pista",
      o.price.trim() && "com preço",
    ]
      .filter(Boolean)
      .join(", ") || "nada ainda";

  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (value || saving) return;
        if (written !== atStart && !window.confirm("Descartar o texto não salvo?")) return;
        onClose();
      }}
    >
      <DialogContent className="max-h-[92dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{draft ? "Editar dilema" : "Novo dilema"}</DialogTitle>
          <DialogDescription>
            Os jogadores veem a situação e as opções. A recompensa só aparece depois da escolha; o
            preço, só para o mestre.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">Situação</span>
            <Textarea
              rows={3}
              value={situation}
              placeholder="Ex.: O contador da ADB quer fugir com a família. Ele tem os documentos."
              onChange={(e) => setSituation(e.target.value)}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">Quem decide</span>
            <select className={FIELD} value={characterId} onChange={(e) => setCharacterId(e.target.value)}>
              <option value="">A mesa toda (votação)</option>
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          {options.map((o, i) => {
            const out = outcomeOf(o.id);
            return (
              <div key={o.id} className="space-y-2 rounded-md border border-border bg-muted/30 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">Opção {i + 1}</span>
                  {options.length > 2 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Tirar opção ${i + 1}`}
                      onClick={() => setOptions((list) => list.filter((x) => x.id !== o.id))}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
                <Textarea
                  rows={2}
                  value={o.text}
                  aria-label={`Texto da opção ${i + 1}`}
                  placeholder="O que o personagem faz"
                  onChange={(e) => setOption(o.id, { text: e.target.value })}
                />
                <div className="flex gap-2">
                  <select
                    className={FIELD}
                    aria-label={`Perícia exigida na opção ${i + 1}`}
                    value={o.skill_key ?? ""}
                    onChange={(e) => setOption(o.id, { skill_key: e.target.value || null })}
                  >
                    <option value="">Qualquer um pode escolher</option>
                    {ATTRIBUTES.map((a) => (
                      <optgroup key={a.key} label={a.name}>
                        {a.skills.map((s) => (
                          <option key={s.key} value={s.key}>
                            Exige {s.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  {o.skill_key && (
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      className="w-20"
                      aria-label={`Valor mínimo de ${ALL_SKILLS.find((s) => s.key === o.skill_key)?.name}`}
                      value={o.skill_min || ""}
                      onChange={(e) =>
                        setOption(o.id, { skill_min: Math.max(0, Math.min(30, Math.floor(Number(e.target.value) || 0))) })
                      }
                    />
                  )}
                </div>
                <details>
                  <summary className="cursor-pointer text-sm">
                    <span className="font-semibold">Lado, recompensa e preço:</span>{" "}
                    <span className="text-muted-foreground">{summary(out)}</span>
                  </summary>
                  <div className="space-y-2 pt-2 text-sm">
                    {characters.some(hasSides) && (
                      <label className="block space-y-1">
                        <span>Lado (a cor só aparece depois da escolha)</span>
                        <select
                          className={FIELD}
                          value={out.side}
                          onChange={(e) => setOutcome(o.id, { side: asSide(e.target.value) })}
                        >
                          <option value="">Nenhum</option>
                          {SIDES.map((s) => (
                            <option key={s.key} value={s.key}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="flex items-center gap-2">
                      <Switch checked={out.mark} onCheckedChange={(mark) => setOutcome(o.id, { mark })} />
                      1 Marca (3 viram 1 ponto de perícia)
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span>Dinheiro para cada um (Rp)</span>
                        <Input
                          type="number"
                          min={0}
                          max={1000000000}
                          value={out.money || ""}
                          onChange={(e) =>
                            setOutcome(o.id, {
                              money: Math.max(0, Math.min(1_000_000_000, Math.floor(Number(e.target.value) || 0))),
                            })
                          }
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Item</span>
                        <select
                          className={FIELD}
                          value={out.item_id}
                          onChange={(e) => setOutcome(o.id, { item_id: e.target.value })}
                        >
                          <option value="">Nenhum</option>
                          {itemsFor(out.item_id).map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label className="block space-y-1">
                      <span>Segredo, só para quem decidiu</span>
                      <Textarea rows={2} value={out.secret} onChange={(e) => setOutcome(o.id, { secret: e.target.value })} />
                    </label>
                    <label className="block space-y-1">
                      <span>Pista em Jejak, para todos</span>
                      <Input
                        value={out.clue_title}
                        placeholder="Título da pista"
                        onChange={(e) => setOutcome(o.id, { clue_title: e.target.value })}
                      />
                    </label>
                    <Textarea
                      rows={2}
                      value={out.clue_body}
                      aria-label="Texto da pista"
                      placeholder="Texto da pista"
                      onChange={(e) => setOutcome(o.id, { clue_body: e.target.value })}
                    />
                    <label className="block space-y-1">
                      <span>Preço futuro (só o mestre vê)</span>
                      <Textarea
                        rows={2}
                        value={out.price}
                        placeholder="Ex.: A família do contador é capturada."
                        onChange={(e) => setOutcome(o.id, { price: e.target.value })}
                      />
                    </label>
                  </div>
                </details>
              </div>
            );
          })}
          {options.length < MAX_OPTIONS && (
            <Button size="sm" variant="outline" onClick={() => setOptions((list) => [...list, newOption()])}>
              <Plus /> Outra opção
            </Button>
          )}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={saving} onClick={() => void save(false)}>
            Guardar para depois
          </Button>
          <Button disabled={saving} onClick={() => void save(true)}>
            Enviar agora
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
