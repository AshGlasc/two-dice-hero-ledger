import { Brain, Minus, Plus, X } from "lucide-react";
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
import { sequelasOf } from "@/lib/downed";
import type { Character } from "@/lib/rpg-queries";
import {
  needsScar,
  sanityOf,
  SANITY_AFTER_SCAR,
  SANITY_LOW,
  sanityMaxOf,
  scarChoices,
  scarsOf,
  type Scar,
} from "@/lib/sanity";
import { changeSanity, eraseScar, takeScar } from "@/lib/sanity-actions";
import { ALL_SKILLS } from "@/lib/skills";
import { cn } from "@/lib/utils";

const skillName = (key: string) => ALL_SKILLS.find((s) => s.key === key)?.name ?? key;
const scarEffect = (s: Scar) => `+1 ${skillName(s.up)}, −1 ${skillName(s.down)}`;

export function SanityPips({ value, max }: { value: number; max: number }) {
  return (
    <span className="flex gap-1" role="img" aria-label={`Sanidade: ${value} de ${max}`}>
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={cn(
            "size-2.5 rounded-full border",
            value <= SANITY_LOW ? "border-destructive" : "border-warning",
            i < value && (value <= SANITY_LOW ? "bg-destructive" : "bg-warning"),
          )}
        />
      ))}
    </span>
  );
}

/** Linha da faixa do jogador: só existe quando a mente foi abalada. */
export function SanityLine({ character }: { character: Character }) {
  const value = sanityOf(character);
  const max = sanityMaxOf(character);
  if (value === max) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span
        className={cn(
          "flex items-center gap-1",
          value <= SANITY_LOW ? "text-destructive" : "text-warning",
        )}
      >
        <Brain className="size-4 shrink-0" /> Sanidade
      </span>
      <SanityPips value={value} max={max} />
      {value <= SANITY_LOW && <span className="text-destructive">No limite: −1 em Psique</span>}
      {needsScar(character) && <ScarPicker character={character} />}
    </div>
  );
}

function ScarPicker({ character }: { character: Character }) {
  // Nunca abre sozinho: por baixo da tela dos dados, o toque para fechá-los escolheria sem querer.
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Scar | null>(null);
  const [saving, setSaving] = useState(false);
  // O estado só trava no próximo desenho da tela; o segundo toque pode chegar antes.
  const busy = useRef(false);
  const choices = scarChoices(character);
  const choose = async (scar: Scar | null) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const mine = await takeScar(character, scar);
      setOpen(false);
      if (!mine) {
        toast("A cicatriz já foi escolhida em outro aparelho.");
        return;
      }
      toast.success(
        scar ? `Cicatriz: ${scar.name}. ${scarEffect(scar)}.` : "A mente se recompôs, por enquanto.",
      );
    } catch (error) {
      busy.current = false;
      toast.error(
        `Não foi possível gravar: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="paint"
        onClick={() => {
          busy.current = false;
          setPicked(null);
          setOpen(true);
        }}
      >
        Escolher cicatriz
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>A mente cedeu</DialogTitle>
            <DialogDescription>
              {choices.length > 0
                ? `O corpo segue de pé, mas a marca é para sempre. Uma cicatriz permanente; a sanidade volta a ${SANITY_AFTER_SCAR}.`
                : `Não sobrou nada novo para quebrar. A sanidade volta a ${SANITY_AFTER_SCAR}.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {choices.map((s) => (
              <button
                key={s.key}
                type="button"
                disabled={saving}
                aria-pressed={picked?.key === s.key}
                onClick={() => setPicked(s)}
                className={cn(
                  "block w-full rounded-md border bg-card p-3 text-left hover:border-primary disabled:opacity-60",
                  picked?.key === s.key ? "border-primary bg-primary/10" : "border-border",
                )}
              >
                <span className="font-display text-xl font-bold uppercase">{s.name}</span>
                <span className="block text-sm text-muted-foreground">{s.text}</span>
                <span className="block text-sm font-semibold">{scarEffect(s)}</span>
              </button>
            ))}
            {choices.length > 0 && (
              <Button
                variant="paint"
                className="h-11 w-full"
                disabled={saving || !picked}
                onClick={() => void choose(picked)}
              >
                {picked ? `Aceitar ${picked.name}` : "Nenhuma cicatriz escolhida"}
              </Button>
            )}
            {choices.length === 0 && (
              <Button
                variant="paint"
                className="w-full"
                disabled={saving}
                onClick={() => void choose(null)}
              >
                Recompor-se
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Cicatrizes da mente e sequelas do corpo, com o efeito já escrito. */
const marksOf = (character: Character) => [
  ...scarsOf(character).map((s) => ({ ...s, effect: scarEffect(s) })),
  ...sequelasOf(character).map((s) => ({ ...s, effect: `−1 ${skillName(s.down)}` })),
];

/** Na ficha: só aparece para quem já tem alguma. */
export function ScarList({ character }: { character: Character }) {
  const marks = marksOf(character);
  if (marks.length === 0) return null;
  return (
    <div className="mt-3 rounded-md border border-border/60 bg-card/60 p-2.5 text-sm">
      <p className="px-1 font-semibold">Cicatrizes e sequelas</p>
      <ul className="mt-1 space-y-1 px-1">
        {marks.map((s) => (
          <li key={s.key}>
            <span className="font-semibold text-primary">{s.name}</span>: {s.effect}.{" "}
            <span className="italic text-muted-foreground">{s.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Painel do mestre: um toque abala ou acalma; tocar numa cicatriz a apaga. */
export function MasterSanity({ character }: { character: Character }) {
  const [busy, setBusy] = useState(false);
  const value = sanityOf(character);
  const waiting = needsScar(character);
  const change = async (delta: number) => {
    setBusy(true);
    await changeSanity(character.id, delta, delta < 0 ? "abalo" : "calma");
    setBusy(false);
  };
  const removeScar = async (scar: { key: string; name: string }) => {
    if (!confirm(`Apagar a marca ${scar.name} de ${character.name}?`)) return;
    try {
      await eraseScar(character.id, scar);
    } catch (error) {
      toast.error(
        `Não foi possível apagar a marca: ${error instanceof Error ? error.message : "erro desconhecido"}`,
      );
    }
  };
  return (
    <div className="mb-3 space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Sanidade</span>
        <SanityPips value={value} max={sanityMaxOf(character)} />
        <span className="ml-auto flex gap-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy || value === 0}
            onClick={() => void change(-1)}
            aria-label={`Abalar ${character.name}: tira 1 de sanidade`}
          >
            <Minus className="size-3.5" /> Abalar
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy || waiting || value === sanityMaxOf(character)}
            onClick={() => void change(1)}
            aria-label={`Acalmar ${character.name}: devolve 1 de sanidade`}
          >
            <Plus className="size-3.5" /> Acalmar
          </Button>
        </span>
      </div>
      {waiting && <p className="text-warning">O jogador está escolhendo uma cicatriz.</p>}
      {marksOf(character).length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-muted-foreground">Marcas:</span>
          {marksOf(character).map((s) => (
            <button
              key={s.key}
              type="button"
              title={s.effect}
              aria-label={`Apagar a marca ${s.name}`}
              onClick={() => void removeScar(s)}
              className="inline-flex min-h-7 items-center gap-1 rounded-sm border border-border px-1.5 text-xs hover:border-destructive"
            >
              {s.name} <X className="size-3" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
