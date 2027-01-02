import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Brain, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { skillValueFor } from "@/lib/combat";
import { bestSkill, INSTINCT_LINES, instinctName } from "@/lib/instinct";
import type { GroupData } from "@/lib/rpg-queries";
import { ALL_SKILLS, ATTRIBUTES } from "@/lib/skills";
import { cn } from "@/lib/utils";

/** Mestre: manda um instinto a um personagem. Com `characterId`, o personagem já vem marcado. */
export function InstinctButton({ group, characterId }: { group: GroupData; characterId?: string }) {
  const [open, setOpen] = useState(false);
  if (!group.characters.length) return null;
  return (
    <>
      <Button type="button" variant="outline" className="min-h-11" onClick={() => setOpen(true)}>
        <Brain /> Instinto
      </Button>
      {open && (
        <InstinctDialog group={group} characterId={characterId} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function InstinctDialog({
  group,
  characterId,
  onClose,
}: {
  group: GroupData;
  characterId?: string | undefined;
  onClose: () => void;
}) {
  const [target, setTarget] = useState(characterId ?? group.characters[0]!.id);
  const [picked, setPicked] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const valueOf = (key: string) => skillValueFor(group, target, key);
  const skill = ALL_SKILLS.find((s) => s.key === (picked ?? bestSkill(valueOf)))!;
  const name = group.characters.find((c) => c.id === target)?.name ?? "";

  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("sanity_whispers").insert({
        character_id: target,
        skill_key: skill.key,
        skill_name: instinctName(skill.name),
        message: message.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(`Instinto enviado a ${name}.`);
      onClose();
    },
    onError: () => toast.error("O instinto não foi enviado."),
  });

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto [overflow-wrap:anywhere]">
        <DialogHeader>
          <DialogTitle>Instinto</DialogTitle>
          <DialogDescription>Voz interior no aparelho de um personagem só.</DialogDescription>
        </DialogHeader>
        {!characterId && (
          <div className="flex flex-wrap gap-2">
            {group.characters.map((c) => (
              <Button
                key={c.id}
                type="button"
                variant={c.id === target ? "default" : "outline"}
                className="min-h-11"
                aria-pressed={c.id === target}
                onClick={() => {
                  setTarget(c.id);
                  setPicked(null);
                }}
              >
                {c.name}
              </Button>
            ))}
          </div>
        )}
        <select
          aria-label="Perícia"
          className="h-11 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm"
          value={skill.key}
          onChange={(e) => setPicked(e.target.value)}
        >
          {ATTRIBUTES.map((a) => (
            <optgroup key={a.key} label={a.name}>
              {ALL_SKILLS.filter((s) => s.attribute === a.key).map((s) => (
                <option key={s.key} value={s.key}>
                  {s.name} ({valueOf(s.key)})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <div className="space-y-2">
          {INSTINCT_LINES[skill.attribute].map((line) => (
            <button
              key={line}
              type="button"
              aria-pressed={message === line}
              onClick={() => setMessage(line)}
              className={cn(
                "min-h-11 w-full rounded-md border px-3 py-2 text-left text-sm italic",
                message === line ? "border-primary bg-primary/10" : "border-border",
              )}
            >
              {line}
            </button>
          ))}
        </div>
        <Textarea
          rows={3}
          maxLength={600}
          aria-label="Texto do instinto"
          placeholder="Ou outro texto"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <Button
          type="button"
          className="min-h-11"
          disabled={!message.trim() || send.isPending}
          onClick={() => send.mutate()}
        >
          <Send /> Enviar a {name}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
