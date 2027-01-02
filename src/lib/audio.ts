/**
 * Engine de Áudio do Eco dos Caídos.
 * Sons sintetizados via Web Audio API (sem dependência de assets externos que possam falhar)
 * e player HTML5 para trilhas sonoras pré-salvas pelo mestre.
 */

type AudioPrefs = {
  muted: boolean;
  volume: number; // 0.0 a 1.0
  ambience: number; // 0.0 a 1.0, multiplica o som ambiente e a música
  effects: number; // 0.0 a 1.0, multiplica os sons curtos
};

const PREFS_KEY = "eco_caidos_audio_prefs";

let prefs: AudioPrefs = {
  muted: false,
  volume: 0.7,
  // Baixo de fábrica: a mesa conversa pelo Discord e o ambiente não pode cobrir as vozes.
  ambience: 0.4,
  effects: 1,
};

const clamp = (v: number) => Math.max(0, Math.min(1, v));

// Carrega preferências locais do jogador
if (typeof window !== "undefined") {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.muted === "boolean") prefs.muted = parsed.muted;
      for (const key of ["volume", "ambience", "effects"] as const) {
        if (typeof parsed[key] === "number") prefs[key] = clamp(parsed[key]);
      }
    }
  } catch {}
}

const listeners = new Set<(p: AudioPrefs) => void>();
function notify() {
  prefs = { ...prefs };
  listeners.forEach((l) => l(prefs));
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {}
  }
}

let audioCtx: AudioContext | null = null;
function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// O navegador só libera som depois do primeiro gesto na página.
if (typeof window !== "undefined") {
  // Já deixa o som pronto: o primeiro golpe não sai mudo.
  const wake = () => {
    void getAudioContext();
    // A trilha barrada pelo navegador na abertura da página começa no primeiro gesto.
    if (trackWanted && bgAudio?.paused) bgAudio.play().catch(() => {});
  };
  window.addEventListener("pointerdown", wake);
  window.addEventListener("keydown", wake);
}

/* ==========================================================================
   SONS CURTOS: golpes, acontecimentos da cena e aviso de turno
   ========================================================================== */

type Noise = {
  at?: number;
  ms: number;
  gain: number;
  type: BiquadFilterType;
  freq: number;
  to?: number;
};
type Tone = {
  at?: number;
  ms: number;
  gain: number;
  wave: OscillatorType;
  from: number;
  to: number;
};
type Sound = { noise?: Noise[]; tone?: Tone[] };

const shot = (at = 0, gain = 0.5): Sound => ({
  noise: [{ at, ms: 170, gain, type: "lowpass", freq: 2600, to: 500 }],
  tone: [{ at, ms: 130, gain: gain * 0.7, wave: "triangle", from: 170, to: 45 }],
});
const together = (parts: Sound[]): Sound => ({
  noise: parts.flatMap((p) => p.noise ?? []),
  tone: parts.flatMap((p) => p.tone ?? []),
});

const SOUNDS: Record<string, Sound> = {
  erro: { noise: [{ ms: 160, gain: 0.16, type: "bandpass", freq: 900, to: 2400 }] },
  corte: { noise: [{ ms: 150, gain: 0.32, type: "highpass", freq: 2200, to: 5200 }] },
  contusao: {
    noise: [{ ms: 80, gain: 0.3, type: "lowpass", freq: 900 }],
    tone: [{ ms: 220, gain: 0.5, wave: "sine", from: 150, to: 45 }],
  },
  soco: { tone: [{ ms: 140, gain: 0.45, wave: "sine", from: 190, to: 60 }] },
  mordida: {
    noise: [
      { ms: 60, gain: 0.34, type: "bandpass", freq: 1500 },
      { at: 90, ms: 90, gain: 0.3, type: "lowpass", freq: 1000 },
    ],
  },
  tiro: shot(),
  rajada: together([0, 70, 140, 210, 280].map((at) => shot(at, 0.36))),
  escopeta: {
    noise: [{ ms: 340, gain: 0.7, type: "lowpass", freq: 1900, to: 250 }],
    tone: [{ ms: 260, gain: 0.5, wave: "triangle", from: 120, to: 35 }],
  },
  flecha: { noise: [{ ms: 220, gain: 0.2, type: "bandpass", freq: 3200, to: 1100 }] },
  explosao: {
    noise: [{ ms: 1300, gain: 0.85, type: "lowpass", freq: 900, to: 90 }],
    tone: [{ ms: 900, gain: 0.7, wave: "sine", from: 85, to: 26 }],
  },
  fogo: { noise: [{ ms: 900, gain: 0.4, type: "bandpass", freq: 500, to: 1300 }] },
  choque: {
    tone: [0, 75, 150, 225].map((at, i) => ({
      at,
      ms: 60,
      gain: 0.16,
      wave: "sawtooth",
      from: i % 2 ? 900 : 1500,
      to: 180,
    })),
  },
  veneno: { noise: [{ ms: 700, gain: 0.16, type: "highpass", freq: 3500, to: 1800 }] },
  nuvem: { noise: [{ ms: 900, gain: 0.22, type: "bandpass", freq: 700, to: 2200 }] },
  raizes: {
    noise: [0, 90, 170].map((at) => ({ at, ms: 60, gain: 0.3, type: "bandpass", freq: 600 })),
    tone: [{ ms: 420, gain: 0.2, wave: "sawtooth", from: 60, to: 110 }],
  },
  mental: { tone: [{ ms: 650, gain: 0.2, wave: "sine", from: 720, to: 240 }] },
  magico: { tone: [{ ms: 600, gain: 0.18, wave: "triangle", from: 330, to: 880 }] },
  dominio: {
    tone: [
      { ms: 900, gain: 0.2, wave: "sine", from: 110, to: 330 },
      { at: 60, ms: 840, gain: 0.16, wave: "sine", from: 116, to: 318 },
    ],
  },
  ruido: {
    noise: [0, 260, 420].map((at) => ({ at, ms: 90, gain: 0.45, type: "lowpass", freq: 700 })),
    tone: [0, 260, 420].map((at) => ({ at, ms: 130, gain: 0.35, wave: "sine", from: 130, to: 70 })),
  },
  infectado: {
    noise: [{ ms: 1100, gain: 0.3, type: "bandpass", freq: 380, to: 160 }],
    tone: [
      { ms: 1100, gain: 0.2, wave: "sawtooth", from: 95, to: 48 },
      { at: 120, ms: 900, gain: 0.14, wave: "sawtooth", from: 71, to: 40 },
    ],
  },
  turno: {
    tone: [
      { ms: 140, gain: 0.16, wave: "sine", from: 660, to: 660 },
      { at: 150, ms: 220, gain: 0.16, wave: "sine", from: 990, to: 990 },
    ],
  },
};

let noiseCache: AudioBuffer | null = null;
/** Dois segundos de chiado, feitos uma vez e reaproveitados por todos os sons. */
function noiseBuffer(ctx: AudioContext) {
  if (noiseCache) return noiseCache;
  noiseCache = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseCache.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noiseCache;
}

/** Toca um som curto no volume do jogo. Nome desconhecido, ou som ainda bloqueado: silêncio. */
export function playSound(name: string) {
  const sound = Object.hasOwn(SOUNDS, name) ? SOUNDS[name] : undefined;
  if (!sound || prefs.muted || prefs.volume <= 0 || prefs.effects <= 0) return;
  try {
    const ctx = getAudioContext();
    // Sem gesto na página, os sons ficariam na fila e sairiam todos juntos no primeiro toque.
    if (!ctx || ctx.state !== "running") return;
    const out = ctx.createGain();
    out.gain.value = prefs.volume * prefs.effects;
    out.connect(ctx.destination);
    const envelope = (at: number, ms: number, gain: number) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(gain, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000);
      g.connect(out);
      return g;
    };
    for (const n of sound.noise ?? []) {
      const at = ctx.currentTime + (n.at ?? 0) / 1000;
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = n.type;
      filter.frequency.setValueAtTime(n.freq, at);
      if (n.to) filter.frequency.exponentialRampToValueAtTime(n.to, at + n.ms / 1000);
      source.connect(filter).connect(envelope(at, n.ms, n.gain));
      source.start(at);
      source.stop(at + n.ms / 1000 + 0.02);
    }
    for (const t of sound.tone ?? []) {
      const at = ctx.currentTime + (t.at ?? 0) / 1000;
      const osc = ctx.createOscillator();
      osc.type = t.wave;
      osc.frequency.setValueAtTime(t.from, at);
      osc.frequency.exponentialRampToValueAtTime(t.to, at + t.ms / 1000);
      osc.connect(envelope(at, t.ms, t.gain));
      osc.start(at);
      osc.stop(at + t.ms / 1000 + 0.02);
    }
  } catch {
    // Som é enfeite: sem ele, o jogo segue.
  }
}

/** Volume final do som ambiente e da música, a partir do nível definido pelo mestre. */
function backgroundVolume(level: number) {
  return prefs.muted ? 0 : clamp(prefs.volume * prefs.ambience * level);
}

/* ==========================================================================
   AMBIÊNCIAS PROCEDURAIS EM LOOP
   ========================================================================== */

export type AmbienceType = "none" | "rain" | "wind" | "fire" | "electricity";

let activeAmbienceType: AmbienceType = "none";
let ambienceGainNode: GainNode | null = null;
let ambienceLevel = 0.5;
let ambienceSources: { stop: () => void }[] = [];

let masterAmbience: { type: AmbienceType; level: number } = { type: "none", level: 0.5 };
let weatherAmbience: AmbienceType = "none";
/** O som que o mestre liga no painel vale mais; sem ele, toca o do tempo da cena. */
function applyAmbience() {
  if (masterAmbience.type !== "none") startAmbience(masterAmbience.type, masterAmbience.level);
  else startAmbience(weatherAmbience, 0.35);
}
export function setAmbience(type: AmbienceType, level = 0.5) {
  masterAmbience = { type, level };
  applyAmbience();
}
export function setWeatherAmbience(type: AmbienceType) {
  weatherAmbience = type;
  applyAmbience();
}

function startAmbience(type: AmbienceType, level: number) {
  ambienceLevel = level;
  if (activeAmbienceType === type && ambienceGainNode) {
    const ctx = getAudioContext();
    if (ctx) {
      ambienceGainNode.gain.setTargetAtTime(backgroundVolume(level), ctx.currentTime, 0.2);
    }
    return;
  }

  // Para ambiente anterior
  ambienceSources.forEach((s) => {
    try {
      s.stop();
    } catch {}
  });
  ambienceSources = [];
  activeAmbienceType = type;

  if (type === "none") return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const mainGain = ctx.createGain();
  mainGain.gain.setValueAtTime(0.001, now);
  mainGain.gain.linearRampToValueAtTime(backgroundVolume(level), now + 0.5);
  mainGain.connect(ctx.destination);
  ambienceGainNode = mainGain;

  const whiteNoise = ctx.createBufferSource();
  whiteNoise.buffer = noiseBuffer(ctx);
  whiteNoise.loop = true;

  switch (type) {
    case "rain": {
      // Chuva: filtro passa-baixa e passa-banda constante
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1000, now);
      filter.Q.setValueAtTime(0.7, now);

      whiteNoise.connect(filter);
      filter.connect(mainGain);
      whiteNoise.start(now);
      ambienceSources.push(whiteNoise);
      break;
    }

    case "wind": {
      // Vento: filtro passa-baixa modulado lentamente por LFO
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(400, now);
      filter.Q.setValueAtTime(3.0, now);

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(0.2, now);
      lfoGain.gain.setValueAtTime(250, now);

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      whiteNoise.connect(filter);
      filter.connect(mainGain);
      whiteNoise.start(now);
      lfo.start(now);
      ambienceSources.push(whiteNoise, lfo);
      break;
    }

    case "fire": {
      // Fogo crepitante: passa-baixa + ressonância baixa
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(800, now);

      whiteNoise.connect(filter);
      filter.connect(mainGain);
      whiteNoise.start(now);
      ambienceSources.push(whiteNoise);
      break;
    }

    case "electricity": {
      // Eletricidade: zumbido de 60Hz + harmônicos
      const hum = ctx.createOscillator();
      hum.type = "sawtooth";
      hum.frequency.setValueAtTime(60, now);

      const humFilter = ctx.createBiquadFilter();
      humFilter.type = "bandpass";
      humFilter.frequency.setValueAtTime(180, now);

      hum.connect(humFilter);
      humFilter.connect(mainGain);
      hum.start(now);
      ambienceSources.push(hum);
      break;
    }
  }
}

/* ==========================================================================
   TRILHAS PRÉ-SALVAS VIA HTML5 AUDIO
   ========================================================================== */

let bgAudio: HTMLAudioElement | null = null;
let currentTrackUrl = "";
let trackLevel = 0.5;
let trackWanted = false;

function applyTrackVolume() {
  if (!bgAudio) return;
  const vol = backgroundVolume(trackLevel);
  bgAudio.volume = vol;
  // No iPhone o volume do player é fixo: só o mudo silencia.
  bgAudio.muted = vol === 0;
}

export function syncBackgroundMusic(url: string, playing: boolean, level = 0.5) {
  if (typeof window === "undefined") return;

  if (!bgAudio) {
    bgAudio = new Audio();
    bgAudio.loop = true;
    bgAudio.crossOrigin = "anonymous";
  }

  trackLevel = level;
  trackWanted = playing && Boolean(url);
  applyTrackVolume();

  if (!playing || !url) {
    if (!bgAudio.paused) bgAudio.pause();
    return;
  }

  if (currentTrackUrl !== url) {
    currentTrackUrl = url;
    bgAudio.src = url;
  }

  if (playing && bgAudio.paused) {
    bgAudio.play().catch(() => {
      // Autoplay bloqueado até interação
    });
  }
}

/* ==========================================================================
   CONTROLES DO USUÁRIO
   ========================================================================== */

function applyBackgroundPrefs() {
  if (ambienceGainNode && audioCtx) {
    ambienceGainNode.gain.setTargetAtTime(
      backgroundVolume(ambienceLevel),
      audioCtx.currentTime,
      0.1,
    );
  }
  applyTrackVolume();
}

export function setMuted(muted: boolean) {
  prefs.muted = muted;
  notify();
  applyBackgroundPrefs();
}

export function setVolume(volume: number) {
  prefs.volume = clamp(volume);
  notify();
  applyBackgroundPrefs();
}

export function setAmbienceVolume(ambience: number) {
  prefs.ambience = clamp(ambience);
  notify();
  applyBackgroundPrefs();
}

export function setEffectsVolume(effects: number) {
  prefs.effects = clamp(effects);
  notify();
}

export function getAudioPrefs(): AudioPrefs {
  return prefs;
}

export function subscribeAudioPrefs(callback: (p: AudioPrefs) => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

