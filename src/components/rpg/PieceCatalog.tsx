import { RotateCw, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { PieceArt } from "@/components/rpg/PieceArt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATALOG, PIECE_GROUPS, searchPieces, type PieceGroup } from "@/lib/map-pieces";
import { cn } from "@/lib/utils";

/** Catálogo de peças do editor: busca, grupos e giro. */
export function PieceCatalog({
  selected, angle, onSelect, onRotate,
}: {
  selected: string | null;
  angle: number;
  onSelect: (id: string) => void;
  onRotate: () => void;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<PieceGroup | null>("Piso");
  const found = useMemo(() => searchPieces(query, group), [query, group]);
  const searching = query.trim() !== "";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-52 flex-1">
          <span className="sr-only">Buscar peça</span>
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Buscar em ${CATALOG.length} peças: mesa, barril, moto`}
            className="pl-9"
          />
        </label>
        <Button size="sm" variant="outline" disabled={!selected} onClick={onRotate}>
          <RotateCw /> Girar peça
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Grupos de peças">
        {PIECE_GROUPS.map((g) => (
          <Button
            key={g}
            size="sm"
            variant={!searching && group === g ? "default" : "outline"}
            aria-pressed={!searching && group === g}
            onClick={() => { setGroup(g); setQuery(""); }}
          >
            {g}
          </Button>
        ))}
      </div>
      {found.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">Nenhuma peça com esse nome.</p>
      ) : (
        <div className="grid max-h-64 grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1.5 overflow-y-auto p-0.5">
          {found.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={selected === x.id}
              onClick={() => onSelect(x.id)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-sm border border-border bg-background p-1.5 text-center text-xs leading-tight hover:border-foreground/50",
                selected === x.id && "border-primary ring-2 ring-primary",
              )}
            >
              <PieceArt id={x.id} angle={selected === x.id ? angle : 0} className="size-11" />
              {x.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
