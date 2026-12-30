import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CUSTOM_TRAIT_LENGTH,
  customTraitsOf,
  MONSTER_TRAITS,
  natureOf,
  NATURES,
  traitsOf,
  type Nature,
} from "@/lib/monster-nature";
import { cn } from "@/lib/utils";

const chip = (on: boolean) =>
  cn(
    "min-h-10 rounded-md border px-3 py-1.5 text-left text-sm transition-colors",
    on ? "border-primary bg-primary/10" : "border-border hover:border-primary/50",
  );

/** Tipo do monstro e traços: os prontos já mexem nos números, os escritos à mão são só texto. */
export function MonsterNaturePicker({
  nature,
  traits,
  onChange,
}: {
  nature: string;
  traits: string[];
  onChange: (nature: Nature, traits: string[]) => void;
}) {
  const [text, setText] = useState("");
  const now = natureOf({ nature });
  const custom = customTraitsOf({ traits });
  const active = traitsOf({ nature, traits }).map((t) => t.key);
  const toggle = (key: string) =>
    onChange(now, [
      ...(active.includes(key) ? active.filter((k) => k !== key) : [...active, key]),
      ...custom,
    ]);
  const add = () => {
    // As chaves dos traços prontos são minúsculas: com maiúscula, o texto livre nunca vira uma delas.
    const typed = text.trim();
    const name = typed.charAt(0).toUpperCase() + typed.slice(1);
    if (!name || traits.some((t) => t.toLowerCase() === name.toLowerCase())) return;
    onChange(now, [...active, ...custom, name]);
    setText("");
  };
  return (
    <div className="space-y-3">
      <div>
        <p className="label-caps mb-2 text-muted-foreground">Tipo</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {NATURES.map((n) => (
            <button
              key={n.key}
              type="button"
              aria-pressed={now === n.key}
              // Os traços do tipo antigo saem; os escritos à mão ficam.
              onClick={() => now !== n.key && onChange(n.key, custom)}
              className={chip(now === n.key)}
            >
              <span className="block font-semibold">{n.name}</span>
              <span className="text-xs text-muted-foreground">{n.text}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="label-caps mb-2 text-muted-foreground">Traços</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MONSTER_TRAITS.filter((t) => t.nature === now).map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={active.includes(t.key)}
              onClick={() => toggle(t.key)}
              className={chip(active.includes(t.key))}
            >
              <span className="block font-semibold">{t.name}</span>
              <span className="text-xs text-muted-foreground">{t.text}</span>
            </button>
          ))}
        </div>
        {custom.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {custom.map((name) => (
              <button
                key={name}
                type="button"
                aria-label={`Tirar o traço ${name}`}
                onClick={() => onChange(now, [...active, ...custom.filter((c) => c !== name)])}
                className={chip(true)}
              >
                {name} ×
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Input
          value={text}
          maxLength={CUSTOM_TRAIT_LENGTH}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            add();
          }}
          placeholder="Traço próprio, ex.: teme a luz"
          aria-label="Traço próprio"
        />
        <Button type="button" variant="outline" disabled={!text.trim()} onClick={add}>
          Adicionar
        </Button>
      </div>
    </div>
  );
}

/** Leitura: tipo e traços numa linha. */
export function MonsterTraitList({ nature, traits }: { nature: string; traits: string[] }) {
  const names = [
    ...traitsOf({ nature, traits }).map((t) => `${t.name} (${t.text})`),
    ...customTraitsOf({ traits }),
  ];
  if (names.length === 0) return null;
  return <p className="text-sm text-muted-foreground">{names.join(" · ")}</p>;
}
