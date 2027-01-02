import { useEffect, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { Volume2, VolumeX } from "lucide-react";
import { appSettingsQuery } from "@/lib/difficulty";
import {
  setAmbience,
  syncBackgroundMusic,
  getAudioPrefs,
  setMuted,
  setVolume,
  setAmbienceVolume,
  setEffectsVolume,
  subscribeAudioPrefs,
  type AmbienceType,
} from "@/lib/audio";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const SERVER_PREFS = { muted: false, volume: 0.7, ambience: 0.4, effects: 1 };
const getServerAudioPrefs = () => SERVER_PREFS;

export function AudioSyncGlobal() {
  const { data: settings } = useQuery(appSettingsQuery);

  const audioPrefs = useSyncExternalStore(
    subscribeAudioPrefs,
    getAudioPrefs,
    getServerAudioPrefs,
  );

  // Sincroniza ambiente e música ditados pelo mestre
  useEffect(() => {
    if (!settings?.audio_settings) return;
    const audio = settings.audio_settings as {
      ambience?: AmbienceType;
      ambience_volume?: number;
      track_url?: string;
      track_playing?: boolean;
      track_volume?: number;
    };

    setAmbience(audio.ambience ?? "none", audio.ambience_volume ?? 0.5);
    syncBackgroundMusic(
      audio.track_url ?? "",
      Boolean(audio.track_playing),
      audio.track_volume ?? 0.5,
    );
  }, [settings?.audio_settings]);

  return null;
}

function VolumeSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const percent = Math.round(value * 100);
  return (
    <div role="group" aria-label={label}>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="font-mono text-[11px]">{percent}%</span>
      </div>
      <Slider
        value={[percent]}
        max={100}
        step={5}
        onValueChange={([val]) => onChange((val ?? 0) / 100)}
        className="h-10 cursor-pointer [&_[role=slider]]:size-6"
      />
    </div>
  );
}

export function AudioControlPill() {
  const audioPrefs = useSyncExternalStore(
    subscribeAudioPrefs,
    getAudioPrefs,
    getServerAudioPrefs,
  );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 text-muted-foreground hover:text-foreground"
          aria-label={audioPrefs.muted ? "Ativar som" : "Silenciar som"}
          title={audioPrefs.muted ? "Som desativado" : `Volume: ${Math.round(audioPrefs.volume * 100)}%`}
        >
          {audioPrefs.muted || audioPrefs.volume === 0 ? (
            <VolumeX className="size-4 text-muted-foreground" />
          ) : (
            <Volume2 className="size-4 text-primary" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[calc(100vw-1.5rem)] p-3 shadow-lg">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Som do Jogo
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-10 px-3 text-xs uppercase font-semibold text-primary"
              onClick={() => setMuted(!audioPrefs.muted)}
            >
              {audioPrefs.muted ? "Desmutar" : "Mutar"}
            </Button>
          </div>
          <VolumeSlider
            label="Volume geral"
            value={audioPrefs.muted ? 0 : audioPrefs.volume}
            onChange={(val) => {
              if (audioPrefs.muted) setMuted(false);
              setVolume(val);
            }}
          />
          <VolumeSlider label="Ambiente" value={audioPrefs.ambience} onChange={setAmbienceVolume} />
          <VolumeSlider label="Efeitos" value={audioPrefs.effects} onChange={setEffectsVolume} />
        </div>
      </PopoverContent>
    </Popover>
  );
}

