-- Pontos de investigação que o mestre marca no mapa (salvos também nos layouts).
ALTER TABLE public.battle_map ADD COLUMN IF NOT EXISTS clue_points jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.map_layouts ADD COLUMN IF NOT EXISTS clue_points jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Casas já andadas na rodada: o jogador pode andar em partes.
ALTER TABLE public.combatants ADD COLUMN IF NOT EXISTS moved_steps integer NOT NULL DEFAULT 0;

-- Quem já percebeu (ou tentou perceber) cada informação de um ponto.
CREATE TABLE IF NOT EXISTS public.map_clue_finds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clue_id text NOT NULL,
  character_id uuid NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  found boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (clue_id, character_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.map_clue_finds TO anon, authenticated;
GRANT ALL ON public.map_clue_finds TO service_role;
ALTER TABLE public.map_clue_finds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Mesa aberta: ler descobertas" ON public.map_clue_finds;
CREATE POLICY "Mesa aberta: ler descobertas" ON public.map_clue_finds FOR SELECT USING (true);
DROP POLICY IF EXISTS "Mesa aberta: criar descobertas" ON public.map_clue_finds;
CREATE POLICY "Mesa aberta: criar descobertas" ON public.map_clue_finds FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Mesa aberta: editar descobertas" ON public.map_clue_finds;
CREATE POLICY "Mesa aberta: editar descobertas" ON public.map_clue_finds FOR UPDATE USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Mesa aberta: apagar descobertas" ON public.map_clue_finds;
CREATE POLICY "Mesa aberta: apagar descobertas" ON public.map_clue_finds FOR DELETE USING (true);

ALTER TABLE public.map_clue_finds REPLICA IDENTITY FULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'map_clue_finds') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.map_clue_finds;
  END IF;
END $$;
