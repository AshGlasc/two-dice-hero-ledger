-- Ferramentas de história: relógio de perigo e segredo pessoal. Totalmente idempotente.

-- Relógio de perigo da mesa: {name, size, filled, visible}. null = sem relógio.
-- Só o mestre grava: o gatilho protect_settings (0044) já recusa o resto.
ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS danger_clock jsonb;

-- Segredo pessoal: objetivo escondido. Tabela própria para o banco esconder dos outros jogadores.
CREATE TABLE IF NOT EXISTS public.character_secrets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL UNIQUE REFERENCES public.characters(id) ON DELETE CASCADE,
  body text NOT NULL DEFAULT '',
  done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.character_secrets FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.character_secrets TO authenticated;
GRANT ALL ON public.character_secrets TO service_role;
ALTER TABLE public.character_secrets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Dono lê o segredo" ON public.character_secrets;
CREATE POLICY "Dono lê o segredo" ON public.character_secrets FOR SELECT TO authenticated
  USING (public.can_edit_character(character_id));
DROP POLICY IF EXISTS "Mestre cria segredo" ON public.character_secrets;
CREATE POLICY "Mestre cria segredo" ON public.character_secrets FOR INSERT TO authenticated
  WITH CHECK (public.has_role((select auth.uid()), 'master'));
DROP POLICY IF EXISTS "Mestre muda segredo" ON public.character_secrets;
CREATE POLICY "Mestre muda segredo" ON public.character_secrets FOR UPDATE TO authenticated
  USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
DROP POLICY IF EXISTS "Mestre apaga segredo" ON public.character_secrets;
CREATE POLICY "Mestre apaga segredo" ON public.character_secrets FOR DELETE TO authenticated
  USING (public.has_role((select auth.uid()), 'master'));

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'character_secrets') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.character_secrets;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
