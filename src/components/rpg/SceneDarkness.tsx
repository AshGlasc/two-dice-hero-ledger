import { useId } from "react";

type Light = { x: number; y: number; radius: number };

/** Escurece a cena e abre clarões nas luzes acesas e em volta dos personagens. */
export function SceneDarkness({
  dark, lights, width, height, cell,
}: {
  dark: number; lights: Light[]; width: number; height: number; cell: number;
}) {
  const id = useId();
  if (dark <= 0) return null;
  return (
    <svg
      aria-hidden="true"
      data-testid="scene-darkness"
      className="pointer-events-none absolute inset-0 transition-opacity"
      width={width}
      height={height}
    >
      <defs>
        <radialGradient id={`${id}g`}>
          <stop offset="35%" stopColor="#000" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <mask id={`${id}m`}>
          <rect width={width} height={height} fill="#fff" />
          {lights.map((l, i) => (
            <circle key={i} cx={(l.x + 0.5) * cell} cy={(l.y + 0.5) * cell} r={(l.radius + 0.5) * cell} fill={`url(#${id}g)`} />
          ))}
        </mask>
      </defs>
      <rect width={width} height={height} fill="#060d14" opacity={dark} mask={`url(#${id}m)`} />
    </svg>
  );
}
