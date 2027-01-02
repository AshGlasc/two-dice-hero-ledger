import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

// Ordem respeita dependências: pais antes dos filhos.
const TABLES = [
  "app_settings", "gm_notes", "monsters", "characters", "documents", "catalog_items",
  "scene_closes", "xp_events", "character_skills", "body_parts", "weapons", "backpack_items",
  "battle_map", "battle_map_items", "map_clue_finds", "map_layouts", "regional_maps", "regional_map_pins",
  "combatants", "combat_state",
  "combat_events", "rolls", "phone_contacts", "messages", "phone_clues",
  "phone_gallery", "sanity_whispers", "whisper_presets",
  "dilemmas", "dilemma_votes", "group_base", "character_secrets",
] as const;

type Table = (typeof TABLES)[number];
type Row = Record<string, unknown>;

/** O banco não deixa editar estas tabelas: linha que ainda existe é mantida, a que sumiu volta. */
const APPEND_ONLY: Table[] = [
  "rolls", "messages", "combat_events", "sanity_whispers", "phone_clues", "phone_gallery",
];

/** Tabelas com uma linha por personagem + chave: o id pode ter mudado desde o backup. */
const CONFLICT_KEY: Partial<Record<Table, string>> = {
  character_skills: "character_id,skill_key",
  body_parts: "character_id,part_key",
  dilemma_votes: "dilemma_id,character_id",
  map_clue_finds: "clue_id,character_id",
  character_secrets: "character_id",
};

const PAGE = 1000;
const BATCH = 200;

/** O banco devolve no máximo 1000 linhas por vez. */
async function readAll(table: Table) {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table).select("*").order("id").range(from, from + PAGE - 1);
    // Tabela que ainda não existe neste banco (migração pendente): nada para guardar.
    if (error?.code === "PGRST205" || error?.code === "42P01") return rows;
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...((data ?? []) as Row[]));
    if ((data?.length ?? 0) < PAGE) return rows;
  }
}

type Backup = { version: 1; created_at: string; tables: Record<string, Row[]> };

export function BackupSection() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function exportAll() {
    setBusy(true);
    try {
      const tables: Record<string, Row[]> = {};
      for (const t of TABLES) tables[t] = await readAll(t);
      const backup: Backup = { version: 1, created_at: new Date().toISOString(), tables };
      const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `eco-dos-caidos-backup-${backup.created_at.slice(0, 16).replace(/[:T]/g, "-")}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success("Backup baixado");
    } catch (e) {
      toast.error(`Falha no backup: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function importFile(file: File) {
    if (!confirm("Restaurar este backup? Dados com o mesmo ID serão substituídos; nada é apagado.")) return;
    setBusy(true);
    const failed: string[] = [];
    try {
      const backup = JSON.parse(await file.text()) as Backup;
      if (!backup?.tables) throw new Error("arquivo inválido");
      // combat_state aponta para combatants; restaura sem o ponteiro e depois completa.
      for (const t of TABLES) {
        const rows = backup.tables[t];
        if (!rows?.length) continue;
        const payload = t === "combat_state"
          ? rows.map((r) => ({ ...r, current_combatant_id: null }))
          : rows;
        for (let i = 0; i < payload.length; i += BATCH) {
          const { error } = await supabase.from(t).upsert(payload.slice(i, i + BATCH) as never, {
            onConflict: CONFLICT_KEY[t] ?? "id",
            ignoreDuplicates: APPEND_ONLY.includes(t),
          });
          if (error) {
            failed.push(`${t}: ${error.message}`);
            break;
          }
        }
      }
      const cs = backup.tables["combat_state"];
      if (cs?.length) await supabase.from("combat_state").upsert(cs as never, { onConflict: "id" });
      await qc.invalidateQueries();
      if (failed.length) toast.error(`Restaurado com falhas: ${failed.join("; ")}`);
      else toast.success("Backup restaurado");
    } catch (e) {
      toast.error(`Falha ao restaurar: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4 space-y-3">
      <h2 className="font-semibold">Backup da mesa</h2>
      <p className="text-sm text-muted-foreground">
        Baixa um arquivo com tudo: fichas, perícias, armas, mochilas, monstros, itens, mapas, Linha e notas.
        Recomendado antes de grandes atualizações. Restaurar recria o que sumiu sem apagar nada.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={exportAll} disabled={busy}><Download className="size-4" /> Baixar backup</Button>
        <Button variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Upload className="size-4" /> Restaurar backup
        </Button>
        <input
          ref={fileRef} type="file" accept="application/json" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ""; }}
        />
      </div>
    </section>
  );
}
