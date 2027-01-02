-- Base do grupo: uma linha por mesa (despensa, rupias, ferimentos tratados e registro) e o limite da mochila.
-- Totalmente idempotente.

-- Espaços de inventário de cada personagem. O mestre aumenta com uma mochila melhor.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS inventory_size integer NOT NULL DEFAULT 10;

-- `version` sobe a cada gravação: dois celulares nunca escrevem por cima um do outro.
CREATE TABLE IF NOT EXISTS public.group_base (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  version integer NOT NULL DEFAULT 0,
  money integer NOT NULL DEFAULT 0 CHECK (money >= 0),
  stash jsonb NOT NULL DEFAULT '[]'::jsonb,
  healed jsonb NOT NULL DEFAULT '[]'::jsonb,
  log jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.group_base (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.group_base TO authenticated;
GRANT ALL ON public.group_base TO service_role;
ALTER TABLE public.group_base ENABLE ROW LEVEL SECURITY;

-- Mesa aberta para quem entrou com PIN: todos leem e mexem. Criar e apagar é do mestre (backup).
DROP POLICY IF EXISTS "Mesa aberta: ler base" ON public.group_base;
CREATE POLICY "Mesa aberta: ler base" ON public.group_base FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Mesa aberta: editar base" ON public.group_base;
CREATE POLICY "Mesa aberta: editar base" ON public.group_base FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Mestre cria base" ON public.group_base;
CREATE POLICY "Mestre cria base" ON public.group_base FOR INSERT TO authenticated
  WITH CHECK (public.has_role((select auth.uid()), 'master'));
DROP POLICY IF EXISTS "Mestre apaga base" ON public.group_base;
CREATE POLICY "Mestre apaga base" ON public.group_base FOR DELETE TO authenticated
  USING (public.has_role((select auth.uid()), 'master'));

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'group_base') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.group_base;
  END IF;
END $$;

-- Sucata: item comum de inventário, gasto nas melhorias. O mestre entrega pelo catálogo.
INSERT INTO public.catalog_items (name, category, description)
SELECT 'Sucata', 'equipment', 'Restos de coisas. Serve para fabricar munição na base.'
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE lower(name) = 'sucata');

NOTIFY pgrst, 'reload schema';

-- Classes do personagem (Médico, Sucateiro, Técnico). Só o mestre marca.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS classes text[] NOT NULL DEFAULT '{}';

CREATE OR REPLACE FUNCTION public.protect_character_classes() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (select auth.uid()) IS NOT NULL AND NOT public.has_role((select auth.uid()), 'master') THEN
    IF (TG_OP = 'INSERT' AND NEW.classes <> '{}')
      OR (TG_OP = 'UPDATE' AND NEW.classes IS DISTINCT FROM OLD.classes) THEN
      RAISE EXCEPTION 'Classe é marcada pelo mestre';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS characters_protect_classes ON public.characters;
CREATE TRIGGER characters_protect_classes BEFORE INSERT OR UPDATE ON public.characters
  FOR EACH ROW EXECUTE FUNCTION public.protect_character_classes();

NOTIFY pgrst, 'reload schema';
