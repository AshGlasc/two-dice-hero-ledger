import { useQuery } from "@tanstack/react-query";
import { Eye, Minus, Plus } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { appSettingsQuery } from "@/lib/difficulty";
import { eyeIdea, eyeOf, eyeText, EYE_MAX } from "@/lib/eye";
import { moveEye } from "@/lib/eye-actions";
import { cn } from "@/lib/utils";

export function useEyeLevel() {
  const { data } = useQuery(appSettingsQuery);
  return eyeOf(data);
}

function EyePips({ value }: { value: number }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={`Olho da Matriz: ${value} de ${EYE_MAX}`}>
      {Array.from({ length: EYE_MAX }, (_, i) => (
        <span
          key={i}
          className={cn("h-2.5 w-3 border border-primary", i < value && "bg-primary")}
        />
      ))}
    </span>
  );
}

/** Na faixa do jogador: só aparece depois que a corporação repara no grupo. */
export function EyeLine() {
  const level = useEyeLevel();
  if (!level) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className="flex items-center gap-1 text-primary">
        <Eye className="size-4 shrink-0" /> Olho da Matriz
      </span>
      <EyePips value={level} />
      <span className="text-muted-foreground">{eyeText(level)}</span>
    </p>
  );
}

/** Controle do mestre: um toque avança ou recua; cheio, vira o botão de recomeçar. */
export function MasterEye() {
  const level = useEyeLevel();
  const [busy, setBusy] = useState(false);
  if (level === null) return null;
  const move = async (delta: number, reason: string) => {
    setBusy(true);
    await moveEye(delta, reason);
    setBusy(false);
  };
  return (
    <section
      aria-label="Olho da Matriz"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-border bg-card px-3 py-2 text-sm"
    >
      <span className="flex items-center gap-2 font-semibold">
        <Eye className="size-4 text-primary" /> Olho da Matriz <EyePips value={level} />
      </span>
      <span className="min-w-0 flex-1 basis-48 text-muted-foreground">
        {eyeText(level)}
        {eyeIdea(level) && <span className="italic"> Ideia: {eyeIdea(level)}</span>}
      </span>
      <span className="ml-auto flex gap-1">
        {level === EYE_MAX ? (
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => void move(-EYE_MAX, "a Matriz agiu e o relógio recomeça")}
          >
            Já agiram: recomeçar
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void move(1, "a Matriz se mexeu")}
          >
            <Plus className="size-3.5" /> Avançar
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy || level === 0}
          onClick={() => void move(-1, "o grupo despistou a Matriz")}
        >
          <Minus className="size-3.5" /> Recuar
        </Button>
      </span>
    </section>
  );
}

/**
 * Trava de um toque. O botão usado fica no lugar, desligado, até os dados cobrirem a tela: sumir na
 * hora faria um toque duplo acertar o que está embaixo.
 */
export function useOneTap() {
  const locked = useRef(false);
  const [holding, setHolding] = useState(false);
  const tap = (run: () => void) => {
    if (locked.current) return;
    locked.current = true;
    setHolding(true);
    setTimeout(() => {
      locked.current = false;
      setHolding(false);
    }, 1200);
    run();
  };
  return { holding, tap };
}

/** Segunda chance de um teste que falhou. O preço de falhar de novo está escrito no botão. */
export function PushButton({
  onPush,
  className,
  disabled = false,
}: {
  onPush: () => void;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      className={cn("h-auto min-h-11 w-full flex-col gap-0 whitespace-normal py-2", className)}
      disabled={disabled}
      onClick={onPush}
    >
      <span className="font-semibold">Forçar a barra</span>
      <span className="text-xs text-muted-foreground">
        Rola de novo. Se falhar, o Olho da Matriz avança.
      </span>
    </Button>
  );
}
