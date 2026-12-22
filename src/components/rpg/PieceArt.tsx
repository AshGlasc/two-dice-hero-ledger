import { pieceOf } from "@/lib/map-pieces";
import { cn } from "@/lib/utils";

/** Desenho de uma peça do catálogo. O SVG vem só do nosso catálogo, nunca de texto do banco. */
export function PieceArt({ id, angle = 0, className }: { id: string; angle?: number; className?: string }) {
  const piece = pieceOf(id);
  if (!piece) return null;
  return (
    <svg
      viewBox="0 0 56 56"
      aria-hidden="true"
      className={cn("pointer-events-none", className)}
      data-piece={id}
    >
      <g transform={`rotate(${angle} 28 28)`} dangerouslySetInnerHTML={{ __html: piece.art }} />
    </svg>
  );
}
