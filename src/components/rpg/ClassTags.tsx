import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Square, SquareCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { supabase } from "@/integrations/supabase/client";
import { CLASSES, classesOf, type ClassKey } from "@/lib/classes";
import type { Character } from "@/lib/rpg-queries";

/** Classes na ficha: o mestre liga e desliga, o jogador só vê. */
export function ClassTags({ character }: { character: Character }) {
  const qc = useQueryClient();
  const { isMaster } = useMasterAuth();
  const classes = classesOf(character);
  if (!classes) return null;

  if (!isMaster)
    return classes.length ? (
      <>
        <span className="label-caps text-muted-foreground">Classes</span>
        {CLASSES.filter((c) => classes.includes(c.key)).map((c) => (
          <Badge key={c.key} variant="outline">
            {c.name}
          </Badge>
        ))}
      </>
    ) : null;

  const toggle = async (key: ClassKey) => {
    const next = classes.includes(key) ? classes.filter((k) => k !== key) : [...classes, key];
    const { data, error } = await supabase
      .from("characters")
      .update({ classes: next })
      .eq("id", character.id)
      .select("id");
    if (error || !data.length) toast.error("Não foi possível mudar a classe.");
    for (const queryKey of [["sheet", character.id], ["characters"], ["group"]])
      await qc.invalidateQueries({ queryKey });
  };

  return (
    <div className="flex w-full flex-wrap items-center gap-2 print:hidden">
      <span className="label-caps text-muted-foreground">Classes</span>
      {CLASSES.map((c) => (
        <Button
          key={c.key}
          type="button"
          size="sm"
          variant={classes.includes(c.key) ? "default" : "outline"}
          aria-pressed={classes.includes(c.key)}
          className="min-h-11"
          onClick={() => void toggle(c.key)}
        >
          {classes.includes(c.key) ? <SquareCheck aria-hidden /> : <Square aria-hidden />}
          {c.name}
        </Button>
      ))}
    </div>
  );
}
