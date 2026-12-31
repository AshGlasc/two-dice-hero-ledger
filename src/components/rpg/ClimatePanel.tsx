import { Biohazard, Bomb, CloudRain, Volume2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SCENE_LIGHTS } from "@/lib/map-pieces";
import {
  BLAST_DICE,
  blastName,
  SCENE_WEATHERS,
  type SceneEvent,
  type Weather,
} from "@/lib/scene-effects";

const field = "h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm";

function Choices<K extends string>({
  title,
  options,
  value,
  onPick,
}: {
  title: string;
  options: readonly { key: K; name: string }[];
  value: string;
  onPick: (key: K) => void;
}) {
  return (
    <section className="space-y-1.5">
      <h3 className="label-caps text-muted-foreground">{title}</h3>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((o) => (
          <Button
            key={o.key}
            size="sm"
            variant={o.key === value ? "default" : "outline"}
            aria-pressed={o.key === value}
            onClick={() => o.key !== value && onPick(o.key)}
          >
            {o.name}
          </Button>
        ))}
      </div>
    </section>
  );
}

/** Tempo, luz e acontecimentos da cena, em um botão só. Exclusivo do mestre. */
export function ClimatePanel({
  weather,
  light,
  infected,
  onWeather,
  onLight,
  onEvent,
}: {
  weather: Weather;
  light: string;
  /** Monstros fúngicos do bestiário. */
  infected: { id: string; name: string }[];
  onWeather: (key: Weather) => void;
  onLight: (key: string) => void;
  onEvent: (event: SceneEvent) => void;
}) {
  const [open, setOpen] = useState(false);
  const [dice, setDice] = useState(1);
  const [chosen, setChosen] = useState("");
  const monster = infected.find((m) => m.id === chosen) ?? infected[0];
  const fire = (event: SceneEvent) => {
    setOpen(false);
    onEvent(event);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <CloudRain /> Clima
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-[min(70vh,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-1rem)] space-y-4 overflow-y-auto p-3"
      >
        <section className="space-y-1.5">
          <h3 className="label-caps text-muted-foreground">Acontecimentos</h3>
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="justify-start"
              onClick={() => fire({ kind: "explosao", dice })}
            >
              <Bomb /> Explosão
            </Button>
            <select
              className={field}
              value={dice}
              onChange={(e) => setDice(Number(e.target.value))}
              aria-label="Dano da explosão"
            >
              {BLAST_DICE.map((n) => (
                <option key={n} value={n}>
                  {blastName(n)}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              className="justify-start"
              disabled={!monster}
              onClick={() => monster && fire({ kind: "infectado", monsterId: monster.id })}
            >
              <Biohazard /> Infectado
            </Button>
            <select
              className={field}
              value={monster?.id ?? ""}
              disabled={!monster}
              onChange={(e) => setChosen(e.target.value)}
              aria-label="Infectado que aparece"
            >
              {!monster && <option value="">Nenhum fúngico</option>}
              {infected.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              className="justify-start"
              onClick={() => fire({ kind: "ruido" })}
            >
              <Volume2 /> Ruído
            </Button>
            <p className="self-center text-xs text-muted-foreground">Som e sinal na casa marcada</p>
          </div>
        </section>
        <Choices title="Tempo" options={SCENE_WEATHERS} value={weather} onPick={onWeather} />
        <Choices title="Luz" options={SCENE_LIGHTS} value={light} onPick={onLight} />
      </PopoverContent>
    </Popover>
  );
}
