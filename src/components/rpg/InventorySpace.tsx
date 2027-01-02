import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { useMasterAuth } from "@/context/MasterAuthContext";
import { supabase } from "@/integrations/supabase/client";
import { capacityOf, isCarried, spacesUsed } from "@/lib/base";
import type { CharacterSheet } from "@/lib/rpg-queries";
import { cn } from "@/lib/utils";

/** "x/10" da mochila. O mestre ajusta o limite quando alguém arranja uma mochila melhor. */
export function InventorySpace({ sheet }: { sheet: CharacterSheet }) {
  const qc = useQueryClient();
  const { isMaster } = useMasterAuth();
  const capacity = capacityOf(sheet.character);
  if (capacity === null) return null;
  const used = spacesUsed(sheet.backpack, sheet.weapons.filter(isCarried).length);

  const save = async (raw: string) => {
    // Campo apagado não é zero.
    if (!raw.trim()) return;
    const size = Math.floor(Number(raw));
    if (!(size >= 0) || size === capacity) return;
    const { data, error } = await supabase
      .from("characters")
      .update({ inventory_size: size })
      .eq("id", sheet.character.id)
      .select("id");
    if (error || !data.length) toast.error("Não foi possível mudar o limite da mochila.");
    await qc.invalidateQueries({ queryKey: ["sheet", sheet.character.id] });
  };

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className={cn("tabular font-semibold", used >= capacity && "text-warning")}>
        Espaços: {used}/{capacity}
      </span>
      {isMaster && (
        <Input
          key={capacity}
          type="number"
          inputMode="numeric"
          min={0}
          defaultValue={capacity}
          aria-label="Limite da mochila"
          className="h-11 w-20"
          onBlur={(e) => {
            if (!e.target.value.trim()) e.target.value = String(capacity);
            else void save(e.target.value);
          }}
        />
      )}
    </div>
  );
}
