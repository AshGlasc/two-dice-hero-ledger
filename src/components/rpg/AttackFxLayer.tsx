import { useEffect, useRef } from "react";

import { onAttackFx, type AttackFx, type FxKind } from "@/lib/attack-fx";
import { playSound } from "@/lib/audio";
import { onBurstChange, isBurstOpen } from "@/lib/roll-burst";

const NS = "http://www.w3.org/2000/svg";
type Point = { x: number; y: number };

const line = (d: string, color: string, w: number, more = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" ${more}/>`;
const dot = (x: number, y: number, q: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${q}" fill="${fill}"/>`;
const star = (n: number, r1: number, r2: number, fill: string) => {
  const pts = Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n;
    const d = i % 2 ? r2 : r1;
    return `${Math.cos(a) * d},${Math.sin(a) * d}`;
  });
  return `<polygon points="${pts.join(" ")}" fill="${fill}"/>`;
};
const flame =
  '<path d="M-12 14Q-15-5-3-13Q-3-24 6-29Q4-15 12-7Q17 8 11 14Q0 18-12 14Z" fill="#e0532a"/><path d="M-6 13Q-8 2 0-7Q7 2 6 12Q0 16-6 13Z" fill="#ffc94d"/>';

const COLOR: Record<FxKind, string> = {
  corte: "#ff8b80", contusao: "#ffd7a1", soco: "#ffd7a1", mordida: "#ff8b80", tiro: "#ffe7a3",
  rajada: "#ffe7a3", escopeta: "#ffe7a3", flecha: "#e9efe6", explosao: "#ffb35c", fogo: "#ffb35c",
  choque: "#a9e2ff", veneno: "#b6e36f", mental: "#d9b8ff", magico: "#9ff0dd", numero: "#ffb35c",
  dominio: "#b9f0d0", raizes: "#a8c98a", nuvem: "#e6efe9", ruido: "#ffe7a3", infectado: "#b6e36f",
};
/** Tiro que erra faz barulho de tiro; faca que erra só corta o ar. */
const LOUD = new Set<FxKind>(["tiro", "rajada", "escopeta", "explosao", "fogo", "choque"]);
const BLEEDS = new Set<FxKind>(["corte", "mordida", "tiro", "rajada", "escopeta", "flecha"]);

/** Camada de efeitos do mapa: desenha cada ataque por cima das casas, sem bloquear os toques. */
export function AttackFxLayer({ width, height, cell }: { width: number; height: number; cell: number }) {
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let alive = true;
    let queue: Promise<void> = Promise.resolve();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const add = (html: string, at?: Point) => {
      const g = document.createElementNS(NS, "g");
      if (at) g.setAttribute("transform", `translate(${at.x} ${at.y})`);
      const inner = document.createElementNS(NS, "g");
      inner.innerHTML = html;
      g.append(inner);
      svg.current?.append(g);
      return { g, inner };
    };
    const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, calm ? 0 : ms));
    const anim = (el: Element | null, frames: Keyframe[], ms: number, more: KeyframeAnimationOptions = {}) => {
      if (!el || typeof el.animate !== "function") return Promise.resolve();
      return el
        .animate(frames, { duration: calm ? 1 : ms, easing: "ease-out", fill: "forwards", ...more })
        .finished.then(() => {}, () => {});
    };
    /** Sem animação, o desenho fica parado este tempo na tela, em vez de sumir na hora. */
    const still = () => new Promise<void>((done) => setTimeout(done, 700));
    const fade = async (part: { g: Element; inner: Element }, ms: number, hold = 0) => {
      if (calm) await still();
      else if (hold) await wait(hold);
      await anim(part.inner, [{ opacity: 1 }, { opacity: 0 }], ms);
      part.g.remove();
    };
    /** Anel que cresce ou aperta e some. */
    const pulse = (part: { g: Element; inner: Element }, frames: Keyframe[], ms: number) =>
      void (calm ? still() : anim(part.inner, frames, ms)).then(() => part.g.remove());
    const shake = (n: number) => {
      if (calm) return;
      void anim(svg.current?.parentElement ?? null, [
        { transform: `translate(${n}px, ${-n}px)` }, { transform: `translate(${-n}px, ${n / 2}px)` }, { transform: "none" },
      ], 190, { fill: "none" });
    };
    const center = (c: Point): Point => ({ x: (c.x + 0.5) * cell, y: (c.y + 0.5) * cell });

    const draw = async (fx: AttackFx, a: Point | null, b: Point) => {
      const angle = a ? Math.atan2(b.y - a.y, b.x - a.x) : 0;
      const deg = (angle * 180) / Math.PI;
      const missed = fx.outcome === "miss" || fx.outcome === "dodge";
      // Ataque que erra passa ao lado do alvo, para dar para ver que errou.
      const end = missed
        ? { x: b.x - Math.sin(angle) * cell * 0.7, y: b.y + Math.cos(angle) * cell * 0.7 }
        : b;
      const flash = () => {
        if (a) void fade(add(`<g transform="rotate(${deg})"><path d="M14-5L36-13L30 0L36 13L14 5Z" fill="#ffe7a3"/></g>`, a), 110);
      };
      const tracer = (to: Point) => {
        if (a) void fade(add(line(`M${a.x + Math.cos(angle) * 18} ${a.y + Math.sin(angle) * 18}L${to.x} ${to.y}`, "#ffe7a3", 2.5)), 150);
      };
      const spark = (at: Point) => void fade(add(star(7, 17, 6, "#fff3cf"), at), 180);
      const fly = async (html: string, ms: number, arc: number, spin: number) => {
        if (!a) return;
        const part = add(html);
        const frames = Array.from({ length: 13 }, (_, i) => {
          const u = i / 12;
          return { transform: `translate(${a.x + (end.x - a.x) * u}px, ${a.y + (end.y - a.y) * u - Math.sin(u * Math.PI) * arc}px) rotate(${deg + spin * u}deg)` };
        });
        await anim(part.inner, frames, ms, { easing: "linear" });
        part.g.remove();
      };
      const burn = (n: number, hold: number) => {
        for (const [x, y] of ([[0, 0], [-20, 10], [20, 12], [-8, 22], [10, -16]] as const).slice(0, n)) {
          const part = add(`<g>${flame}</g>`, { x: end.x + x, y: end.y + y });
          if (!calm)
            void anim(part.inner.firstElementChild, [{ transform: "scale(1)" }, { transform: "scale(.88,1.18)" }, { transform: "scale(1.06,.92)" }, { transform: "scale(1)" }], 380 + n * 9, { iterations: 8 });
          void fade(part, 400, hold);
        }
      };

      const sound = missed && !LOUD.has(fx.kind) ? "erro" : fx.kind;
      // Granada e garrafa voam antes de estourar.
      const flight = !a || calm ? 0 : fx.kind === "explosao" ? 420 : fx.kind === "fogo" ? 460 : 0;
      if (flight) setTimeout(() => alive && playSound(sound), flight);
      else playSound(sound);

      switch (fx.kind) {
        case "corte": {
          const s = add(`<g transform="rotate(${deg - 45})"><path d="M-30 6Q0-26 30 6Q0-12-30 6Z" fill="#f4f7f2"/></g>`, end);
          await anim(s.inner, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], 120);
          void fade(s, 240);
          break;
        }
        case "mordida": {
          const teeth = "M-24 0L-18 14L-12 0L-6 14L0 0L6 14L12 0L18 14L24 0Z";
          const up = add(`<path d="${teeth}" fill="#f4f1e4"/>`, end);
          const low = add(`<g transform="scale(1 -1)"><path d="${teeth}" fill="#f4f1e4"/></g>`, end);
          await Promise.all([
            anim(up.inner, [{ transform: "translateY(-26px)" }, { transform: "translateY(-5px)" }], 150),
            anim(low.inner, [{ transform: "translateY(26px)" }, { transform: "translateY(5px)" }], 150),
          ]);
          void fade(up, 180); void fade(low, 180);
          break;
        }
        case "soco":
        case "contusao": {
          const s = add(star(fx.kind === "soco" ? 8 : 11, 26, 13, "#ffd7a1") + star(8, 15, 8, "#fff"), end);
          await anim(s.inner, [{ transform: "scale(.2)" }, { transform: "scale(1)" }], 110);
          if (fx.kind === "contusao") shake(4);
          void fade(s, 200);
          break;
        }
        case "tiro":
          flash(); tracer(end); spark(end); shake(3); await wait(90);
          break;
        case "rajada":
          for (let i = 0; i < 5; i++) {
            const to = { x: end.x + ((i * 13) % 17) - 8, y: end.y + ((i * 19) % 17) - 8 };
            flash(); tracer(to); spark(to); shake(2); await wait(70);
          }
          break;
        case "escopeta":
          flash();
          for (let i = -2; i <= 2; i++) {
            const to = { x: end.x - Math.sin(angle) * i * 9, y: end.y + Math.cos(angle) * i * 9 };
            tracer(to); spark(to);
          }
          shake(6); await wait(110);
          break;
        case "flecha":
          await fly(line("M-16 0H12", "#c5a56a", 2.5) + '<path d="M10-5L20 0L10 5Z" fill="#dfe5e2"/>', 230, 0, 0);
          break;
        case "explosao": {
          await fly(dot(0, 0, 6, "#3a4a3d"), 420, 60, 720);
          shake(8);
          const s = add(dot(0, 0, 46, "#e0532a") + dot(0, 0, 32, "#ffb35c") + dot(0, 0, 17, "#fff3cf"), end);
          await anim(s.inner, [{ transform: "scale(.15)" }, { transform: "scale(1)" }], 170);
          void fade(s, 320);
          void fade(add([[0, 0], [-26, 8], [22, 14], [4, -22]].map(([x, y]) => dot(x!, y!, 16, "#4b5350")).join(""), end), 900, 120);
          break;
        }
        case "fogo":
          await fly('<rect x="-4" y="-8" width="8" height="16" fill="#3f9159"/><circle cx="0" cy="-11" r="5" fill="#f58a2e"/>', 460, 70, 720);
          shake(4); burn(5, 1700); await wait(120);
          break;
        case "choque":
          for (let i = 0; i < 4; i++) {
            const s = a ?? { x: end.x - 40, y: end.y - 40 };
            let d = `M${s.x} ${s.y}`;
            for (let j = 1; j < 8; j++)
              d += `L${s.x + ((end.x - s.x) * j) / 8 + ((i * 29 + j * 47) % 22) - 11} ${s.y + ((end.y - s.y) * j) / 8 + ((i * 41 + j * 31) % 22) - 11}`;
            d += `L${end.x} ${end.y}`;
            const bolt = add(line(d, "#8fd8ff", 7, 'opacity=".35"') + line(d, "#f2fbff", 2.2));
            // Sem animação, só o último raio fica à mostra.
            await (calm && i === 3 ? still() : wait(75));
            bolt.g.remove();
          }
          break;
        case "veneno":
          for (const [x, y] of [[0, 0], [-18, 8], [16, 12], [6, -16]] as const) {
            const part = add(`<circle r="17" fill="#86b33c" opacity=".5"/>`, { x: end.x + x, y: end.y + y });
            void anim(part.inner.firstElementChild, [{ transform: "scale(.2)" }, { transform: "scale(1.25)" }], 700);
            void fade(part, 500, 800);
          }
          await wait(260);
          break;
        case "mental":
        case "magico": {
          const color = COLOR[fx.kind];
          for (let i = 0; i < 3; i++) {
            const ring = add(`<circle r="30" fill="none" stroke="${color}" stroke-width="3"/>`, end);
            // Mental aperta para dentro; mágico se espalha.
            pulse(ring, fx.kind === "mental"
              ? [{ transform: "scale(1.5)", opacity: 0 }, { transform: "scale(.2)", opacity: 1 }]
              : [{ transform: "scale(.2)", opacity: 1 }, { transform: "scale(1.5)", opacity: 0 }], 420);
            await wait(110);
          }
          await wait(200);
          break;
        }
        case "nuvem":
          for (const [x, y] of [[0, 0], [-40, 14], [38, 20], [10, -40], [-26, -30], [30, -22]] as const) {
            const part = add(`<circle r="30" fill="#e6efe9" opacity=".5"/>`, { x: end.x + x, y: end.y + y });
            void anim(part.inner.firstElementChild, [{ transform: "scale(.2)" }, { transform: "scale(1.3)" }], 800);
            void fade(part, 700, 1100);
          }
          await wait(260);
          break;
        case "raizes": {
          const roots = add([0, 60, 120, 180, 240, 300]
            .map((r) => `<g transform="rotate(${r})">${line("M30 0Q22 10 14 2T2 0", "#7c9a5c", 4)}</g>`).join(""), end);
          await anim(roots.inner, [{ transform: "scale(1.6) rotate(-40deg)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], 260);
          void fade(roots, 500, 900);
          break;
        }
        case "dominio": {
          // Um fio liga quem domina ao alvo.
          if (a) void fade(add(line(`M${a.x} ${a.y}Q${(a.x + end.x) / 2} ${(a.y + end.y) / 2 - 40} ${end.x} ${end.y}`, COLOR.dominio, 2.5, 'stroke-dasharray="4 7"')), 500, 700);
          for (let i = 0; i < 3; i++) {
            const ring = add(`<circle r="30" fill="none" stroke="${COLOR.dominio}" stroke-width="3"/>`, end);
            pulse(ring, [{ transform: "scale(1.7)", opacity: 0 }, { transform: "scale(.5)", opacity: 1 }], 520);
            await wait(150);
          }
          await wait(200);
          break;
        }
        case "ruido":
          for (const pause of [0, 260, 160]) {
            await wait(pause);
            const ring = add(`<circle r="34" fill="none" stroke="${COLOR.ruido}" stroke-width="3"/>`, end);
            pulse(ring, [{ transform: "scale(.2)", opacity: 1 }, { transform: "scale(1.9)", opacity: 0 }], 700);
          }
          // Fica um tempo na tela, com ou sem animação: o sinal é o aviso.
          {
            const mark = add(`<text text-anchor="middle" y="9" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="30" fill="${COLOR.ruido}" stroke="#0a1112" stroke-width="4" paint-order="stroke">?</text>`, end);
            setTimeout(() => void fade(mark, 500), 3000);
          }
          break;
        case "infectado":
          shake(3);
          for (const [x, y] of [[0, 0], [-20, 10], [18, 14], [4, -20]] as const) {
            const part = add(`<circle r="20" fill="#7e9a3c" opacity=".5"/>`, { x: end.x + x, y: end.y + y });
            void anim(part.inner.firstElementChild, [{ transform: "scale(.2)" }, { transform: "scale(1.5)" }], 900);
            void fade(part, 700, 700);
          }
          await wait(300);
          break;
        case "numero":
          break;
      }

      if (!missed && BLEEDS.has(fx.kind) && fx.damage > 0) {
        const n = Math.min(12, 4 + fx.damage);
        const drops = Array.from({ length: n }, (_, i) => {
          const t = angle - 0.6 + (i * 1.2) / n;
          const d = 16 + ((i * 17) % 20);
          return dot(Math.cos(t) * d, Math.sin(t) * d, 1.5 + (i % 3), "#8f1f1c");
        });
        const stain = add(drops.join(""), b);
        svg.current?.prepend(stain.g);
        void fade(stain, 2500, 9000);
      }
    };

    const label = async (fx: AttackFx, at: Point) => {
      const words = { miss: "Errou", dodge: "Esquivou", hit: fx.damage > 0 ? `-${fx.damage}` : "Acertou", crit: fx.damage > 0 ? `-${fx.damage}!` : "Acertou", area: "" }[fx.outcome];
      if (!words) return;
      const missed = fx.outcome === "miss" || fx.outcome === "dodge";
      const size = missed || fx.damage === 0 ? 18 : fx.outcome === "crit" ? 38 : 28;
      const part = add(
        `<text y="-16" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="${size}" fill="${missed ? "#e6ebe4" : COLOR[fx.kind]}" stroke="#0a1112" stroke-width="4" paint-order="stroke">${words}</text>`,
        // Na primeira linha do mapa o número sairia para fora.
        { x: at.x, y: Math.max(at.y, 46) },
      );
      await anim(part.inner, [{ transform: "translateY(10px)", opacity: 0 }, { transform: "none", opacity: 1 }], 160);
      await new Promise((done) => setTimeout(done, 900));
      await anim(part.inner, [{ opacity: 1 }, { opacity: 0 }], 250);
      part.g.remove();
    };

    const burstClosed = () =>
      new Promise<void>((done) => {
        if (!isBurstOpen()) return done();
        const stop = onBurstChange((open) => {
          if (!open) { stop(); done(); }
        });
      });

    const off = onAttackFx((fx) => {
      queue = queue.then(async () => {
        // O aviso dos dados cobre a tela: o golpe só aparece depois que ele fecha.
        if (fx.kind !== "numero" && !fx.scene) await new Promise((done) => setTimeout(done, 900));
        await burstClosed();
        if (!alive || !svg.current) return;
        const to = center(fx.to);
        await draw(fx, fx.from && center(fx.from), to);
        if (alive) void label(fx, to);
      }).catch((error: unknown) => console.error("Efeito de ataque falhou.", error));
    });
    return () => {
      alive = false;
      off();
    };
  }, [cell]);

  return (
    <svg
      ref={svg}
      aria-hidden="true"
      data-testid="attack-fx"
      className="pointer-events-none absolute inset-0 z-20 overflow-visible"
      width={width}
      height={height}
    />
  );
}
