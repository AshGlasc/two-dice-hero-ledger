import { afterEach, describe, expect, it, vi } from "vitest";

const KEY = "eco_caidos_audio_prefs";

class FakeAudio {
  static last: FakeAudio;
  paused = true;
  muted = false;
  volume = 1;
  constructor() {
    FakeAudio.last = this;
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
}

async function load(saved?: object) {
  vi.resetModules();
  const store = new Map(saved ? [[KEY, JSON.stringify(saved)]] : []);
  vi.stubGlobal("window", { addEventListener: () => {} });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
  vi.stubGlobal("Audio", FakeAudio);
  return import("./audio");
}

afterEach(() => vi.unstubAllGlobals());

describe("preferências de som do aparelho", () => {
  it("mantém o valor antigo salvo e completa os novos", async () => {
    const audio = await load({ muted: true, volume: 0.3 });
    expect(audio.getAudioPrefs()).toEqual({ muted: true, volume: 0.3, ambience: 0.4, effects: 1 });
  });

  it("respeita o nível da trilha ao mudar volume, ambiente e mudo", async () => {
    const audio = await load();
    audio.syncBackgroundMusic("trilha.mp3", true, 0.5);
    expect(FakeAudio.last.volume).toBeCloseTo(0.7 * 0.4 * 0.5);

    audio.setVolume(1);
    expect(FakeAudio.last.volume).toBeCloseTo(0.4 * 0.5);

    audio.setAmbienceVolume(0);
    expect(FakeAudio.last.muted).toBe(true);

    audio.setAmbienceVolume(1);
    audio.setMuted(true);
    audio.setMuted(false);
    expect(FakeAudio.last.volume).toBeCloseTo(0.5);
    expect(FakeAudio.last.muted).toBe(false);
  });
});
