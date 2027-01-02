// Relógio de perigo: um só para a mesa, guardado em `app_settings.danger_clock` (migração 0052).

export const CLOCK_SIZES = [4, 6, 8] as const;

export type Clock = { name: string; size: number; filled: number; visible: boolean };

const clamp = (filled: number, size: number) => Math.min(size, Math.max(0, filled));

export function parseClock(raw: unknown): Clock | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const c = raw as Record<string, unknown>;
  const size = CLOCK_SIZES.find((s) => s === c["size"]);
  if (typeof c["name"] !== "string" || !c["name"] || !size) return null;
  const filled = Number.isInteger(c["filled"]) ? (c["filled"] as number) : 0;
  return { name: c["name"], size, filled: clamp(filled, size), visible: c["visible"] === true };
}

export const stepClock = (clock: Clock, step: number): Clock => ({
  ...clock,
  filled: clamp(clock.filled + step, clock.size),
});

export const isFull = (clock: Clock) => clock.filled >= clock.size;
