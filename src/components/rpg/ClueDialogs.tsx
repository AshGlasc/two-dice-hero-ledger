import { Plus, Search, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PushButton } from "@/components/rpg/Eye";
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
import {
  clueId,
  findOf,
  hasExtra,
  hasPushed,
  newReading,
  successChance,
  type CluePoint,
  type ClueReading,
} from "@/lib/clues";
import { canPush } from "@/lib/eye";
import { passesPassive } from "@/lib/passives";
import type { MapClueFind } from "@/lib/rpg-queries";
import { ALL_SKILLS, ATTRIBUTES, DIFFICULTIES } from "@/lib/skills";

type Person = { id: string; name: string };
type SkillValue = (characterId: string, skillKey: string) => number;

const skillName = (key: string) => ALL_SKILLS.find((s) => s.key === key)?.name ?? key;
const FIELD = "h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm";

/** O mestre escreve o que cada perícia revela num ponto do mapa. */
export function ClueEditor({
  point,
  isNew,
  people,
  finds,
  skillValue,
  onSave,
  onDelete,
  onReset,
  onClose,
}: {
  point: CluePoint;
  isNew: boolean;
  people: Person[];
  finds: MapClueFind[];
  skillValue: SkillValue;
  onSave: (point: CluePoint) => void;
  onDelete: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(point);
  const setReading = (id: string, patch: Partial<ClueReading>) =>
    setDraft((d) => ({
      ...d,
      readings: d.readings.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  const ids = point.readings.map((r) => clueId(point, r));
  const touched = finds.some((f) => ids.includes(f.clue_id));

  const save = () => {
    const readings = draft.readings.filter((r) => r.text.trim());
    if (!readings.length) {
      toast.error("O ponto exige pelo menos uma informação.");
      return;
    }
    onSave({
      ...draft,
      title: draft.title.trim() || "Algo chama atenção",
      about: draft.about.trim(),
      readings,
    });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isNew ? "Novo ponto de investigação" : "Ponto de investigação"}</DialogTitle>
          <DialogDescription>
            Cada perícia pode revelar uma coisa diferente no mesmo lugar.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">Informações do local</span>
            <Input
              value={draft.title}
              maxLength={60}
              placeholder="Ex.: Mesa revirada"
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">O que qualquer um vê (opcional)</span>
            <Textarea
              rows={2}
              value={draft.about}
              placeholder="Ex.: Papéis espalhados e uma xícara ainda morna."
              onChange={(e) => setDraft({ ...draft, about: e.target.value })}
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={draft.visible}
                onCheckedChange={(visible) => setDraft({ ...draft, visible })}
              />
              {draft.visible ? "Os jogadores veem o ponto" : "Escondido até alguém descobrir"}
            </label>
            <label className="flex items-center gap-2 text-sm">
              Perceber a
              <select
                className="h-9 rounded-md border border-border bg-background px-2 text-sm"
                value={draft.range}
                onChange={(e) => setDraft({ ...draft, range: Number(e.target.value) })}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "casa" : "casas"}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {draft.readings.map((r) => {
            const alone = people.filter((c) => passesPassive(skillValue(c.id, r.skill), r.difficulty));
            const done = finds.filter((f) => f.clue_id === clueId(draft, r));
            return (
              <div key={r.id} className="space-y-2 rounded-md border border-border bg-muted/30 p-3">
                <div className="flex gap-2">
                  <select
                    className={FIELD}
                    aria-label="Perícia"
                    value={r.skill}
                    onChange={(e) => setReading(r.id, { skill: e.target.value })}
                  >
                    {ATTRIBUTES.map((a) => (
                      <optgroup key={a.key} label={a.name}>
                        {a.skills.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <select
                    className={FIELD}
                    aria-label="Dificuldade"
                    value={r.difficulty}
                    onChange={(e) => setReading(r.id, { difficulty: Number(e.target.value) })}
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.name} ({d.value})
                      </option>
                    ))}
                  </select>
                  {draft.readings.length > 1 && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="shrink-0"
                      aria-label={`Tirar ${skillName(r.skill)}`}
                      onClick={() =>
                        setDraft((d) => ({ ...d, readings: d.readings.filter((x) => x.id !== r.id) }))
                      }
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
                <Textarea
                  rows={3}
                  value={r.text}
                  aria-label={`Informação de ${skillName(r.skill)}`}
                  placeholder="O que o personagem descobre…"
                  onChange={(e) => setReading(r.id, { text: e.target.value })}
                />
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={r.passive}
                    onCheckedChange={(passive) => setReading(r.id, { passive })}
                  />
                  Quem é bom nisso percebe sem rolar
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={!!r.key}
                    onCheckedChange={(key) => setReading(r.id, { key })}
                  />
                  Pista importante: ninguém fica sem ela
                </label>
                {r.key && (
                  <>
                    <p className="text-xs text-muted-foreground">
                      Quem falha acha do mesmo jeito, mas o Olho da Matriz avança. Procurar em volta
                      também acha, com qualquer perícia.
                    </p>
                    <Textarea
                      rows={2}
                      value={r.extra ?? ""}
                      aria-label={`Detalhe a mais de ${skillName(r.skill)}`}
                      placeholder="Detalhe a mais para quem passar no teste (opcional)"
                      onChange={(e) => setReading(r.id, { extra: e.target.value })}
                    />
                  </>
                )}
                {r.passive && (
                  <p className="text-xs text-muted-foreground">
                    {alone.length
                      ? `Percebem só de chegar perto: ${alone.map((c) => c.name).join(", ")}. Os outros rolam.`
                      : "Ninguém percebe sozinho nesta dificuldade; todos precisam rolar."}
                  </p>
                )}
                {done.length > 0 && (
                  <p className="text-xs font-semibold">
                    {done
                      .map(
                        (f) =>
                          `${people.find((c) => c.id === f.character_id)?.name ?? "Alguém"} ${f.found ? "descobriu" : "não percebeu"}`,
                      )
                      .join(" · ")}
                  </p>
                )}
              </div>
            );
          })}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setDraft((d) => ({ ...d, readings: [...d.readings, { ...newReading(), skill: "logica" }] }))
            }
          >
            <Plus /> Outra perícia
          </Button>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {!isNew && (
              <Button type="button" variant="ghost" className="text-destructive" onClick={onDelete}>
                Apagar ponto
              </Button>
            )}
            {touched && (
              <Button type="button" variant="ghost" onClick={onReset}>
                Deixar tentar de novo
              </Button>
            )}
          </div>
          <Button type="button" onClick={save}>
            Salvar ponto
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** O jogador examina um ponto e escolhe com qual perícia tentar. */
export function InvestigateDialog({
  point,
  person,
  finds,
  skillValue,
  near,
  eye,
  onRoll,
  onPush,
  onClose,
}: {
  point: CluePoint;
  person: Person;
  finds: MapClueFind[];
  skillValue: SkillValue;
  near: boolean;
  /** Passo do Olho da Matriz (null = o banco ainda não tem). */
  eye: number | null;
  onRoll: (reading: ClueReading) => void;
  onPush: (reading: ClueReading) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{point.title}</DialogTitle>
          <DialogDescription>
            {point.about || `${person.name} examina o lugar. Cada perícia tem uma chance.`}
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2">
          {point.readings.map((r) => {
            const find = findOf(finds, person.id, point, r);
            const value = skillValue(person.id, r.skill);
            if (find?.found)
              return (
                <li key={r.id} className="rounded-md border border-success/50 bg-success/10 p-3">
                  <p className="text-sm font-bold">{skillName(r.skill)}</p>
                  <p className="whitespace-pre-wrap text-sm">{r.text}</p>
                  {r.extra && hasExtra(finds, person.id, point, r) && (
                    <p className="mt-2 whitespace-pre-wrap text-sm">{r.extra}</p>
                  )}
                </li>
              );
            const spent = !!find && !r.key;
            const canForce = spent && near && canPush(eye) && !hasPushed(finds, person.id, point, r);
            const chance = successChance(value, r.difficulty);
            if (canForce)
              return (
                <li key={r.id} className="rounded-md border border-border p-3">
                  <p className="mb-2 flex justify-between gap-3 text-sm">
                    <span className="font-semibold">{skillName(r.skill)}: não achou nada</span>
                    <span className="shrink-0 text-muted-foreground">{chance}%</span>
                  </p>
                  <PushButton onPush={() => onPush(r)} />
                </li>
              );
            return (
              <li key={r.id}>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto w-full justify-between gap-3 whitespace-normal py-2.5 text-left"
                  disabled={spent || !near}
                  onClick={() => onRoll(r)}
                >
                  <span>
                    {skillName(r.skill)} <span className="text-muted-foreground">+{value}</span>
                  </span>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {spent
                      ? "Já tentou"
                      : r.key
                        ? canPush(eye)
                          ? `Vai achar · ${chance}% sem ser notado`
                          : "Vai achar"
                        : `${DIFFICULTIES.find((d) => d.value === r.difficulty)?.name ?? r.difficulty} · ${chance}%`}
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
        {!near && (
          <p className="text-sm text-muted-foreground">Longe demais. Investigar exige proximidade, no próprio turno.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

const SEARCH_FIRST = ["percepcao", "calculo_visual", "logica", "calafrios", "enciclopedia", "mao_leve"];

/** Procurar em volta sem um ponto marcado: escolhe a perícia e rola. */
export function SearchDialog({
  person,
  skillValue,
  onRoll,
  onClose,
}: {
  person: Person;
  skillValue: SkillValue;
  onRoll: (skillKey: string) => void;
  onClose: () => void;
}) {
  const [all, setAll] = useState(false);
  const skills = all ? ALL_SKILLS : ALL_SKILLS.filter((s) => SEARCH_FIRST.includes(s.key));
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] grid-cols-1 overflow-y-auto [overflow-wrap:anywhere] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Procurar em volta</DialogTitle>
          <DialogDescription>
            Com qual perícia {person.name} examina o lugar? Repetir a mesma no mesmo lugar não muda o
            resultado.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2">
          {skills.map((s) => (
            <Button
              key={s.key}
              type="button"
              variant="outline"
              className="h-auto justify-between whitespace-normal py-2 text-left"
              title={s.description}
              onClick={() => onRoll(s.key)}
            >
              {s.name} <span className="text-muted-foreground">+{skillValue(person.id, s.key)}</span>
            </Button>
          ))}
        </div>
        {!all && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setAll(true)}>
            <Search /> Ver todas as perícias
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
