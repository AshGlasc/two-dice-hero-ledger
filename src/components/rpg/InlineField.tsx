import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type InlineFieldProps = {
  value: string;
  /** Devolver `false` recusa o texto: o campo volta ao valor salvo. */
  onSave: (value: string) => unknown;
  placeholder?: string;
  label: string;
  multiline?: boolean;
  required?: boolean;
  className?: string;
};

/** Campo que salva sozinho quando você sai dele. */
export function InlineField({
  value,
  onSave,
  placeholder,
  label,
  multiline,
  required,
  className,
}: InlineFieldProps) {
  const [draft, setDraft] = useState(value);
  /** O que já foi mandado salvar e ainda não voltou em `value`. */
  const sent = useRef<string | null>(null);
  useEffect(() => {
    sent.current = null;
    setDraft(value);
  }, [value]);

  const commit = (closing = false) => {
    if (draft === value) return;
    const next = draft.trim();
    if (required && !next) {
      setDraft(value);
      return;
    }
    // Ao fechar, não repete o que a saída do campo já mandou salvar.
    if (next !== value && !(closing && next === sent.current)) {
      sent.current = next;
      if (onSave(next) === false && !closing) setDraft(value);
    }
  };

  // Fechar uma janela tira o campo da tela sem "sair" dele: salva o que ficou digitado.
  const latest = useRef(commit);
  latest.current = commit;
  useEffect(() => () => latest.current(true), []);

  const shared = {
    "aria-label": label,
    value: draft,
    placeholder,
    onBlur: () => commit(),
    className: cn(
      "border-transparent bg-transparent shadow-none hover:border-border focus-visible:border-primary focus-visible:ring-0",
      className,
    ),
  };

  if (multiline) {
    return <Textarea {...shared} rows={4} onChange={(e) => setDraft(e.target.value)} />;
  }
  return (
    <Input
      {...shared}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
    />
  );
}
