-- NPCs carregam itens e deixam cair ao ficar sem PV; itens podem abrir um arquivo (texto, foto ou
-- link) na tela de quem pega. Totalmente idempotente.

-- O que cada ficha carrega: [{uid, catalog_item_id, name}].
ALTER TABLE public.monsters ADD COLUMN IF NOT EXISTS loot jsonb NOT NULL DEFAULT '[]'::jsonb;
-- NULL = carrega o que está na ficha; lista = o que este NPC em cena tem agora.
ALTER TABLE public.combatants ADD COLUMN IF NOT EXISTS loot jsonb;

CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  body text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO anon, authenticated;
GRANT ALL ON public.documents TO service_role;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Mesa aberta: ler arquivos" ON public.documents;
CREATE POLICY "Mesa aberta: ler arquivos" ON public.documents FOR SELECT USING (true);
DROP POLICY IF EXISTS "Mesa aberta: criar arquivos" ON public.documents;
CREATE POLICY "Mesa aberta: criar arquivos" ON public.documents FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Mesa aberta: editar arquivos" ON public.documents;
CREATE POLICY "Mesa aberta: editar arquivos" ON public.documents FOR UPDATE USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Mesa aberta: apagar arquivos" ON public.documents;
CREATE POLICY "Mesa aberta: apagar arquivos" ON public.documents FOR DELETE USING (true);

ALTER TABLE public.catalog_items
  ADD COLUMN IF NOT EXISTS document_id uuid REFERENCES public.documents(id) ON DELETE SET NULL;
ALTER TABLE public.backpack_items
  ADD COLUMN IF NOT EXISTS document_id uuid REFERENCES public.documents(id) ON DELETE SET NULL;
-- Falso até o dono fechar o arquivo pela primeira vez: é o que faz ele abrir sozinho.
ALTER TABLE public.backpack_items ADD COLUMN IF NOT EXISTS document_seen boolean NOT NULL DEFAULT false;

-- Fica no banco para valer em qualquer tela e cair uma vez só, mesmo com dois golpes juntos.
CREATE OR REPLACE FUNCTION public.drop_npc_loot()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  bag jsonb;
BEGIN
  IF NEW.kind <> 'monster' OR coalesce(NEW.hp_current, 1) > 0 OR coalesce(OLD.hp_current, 1) <= 0
     OR NEW.pos_x IS NULL OR NEW.pos_y IS NULL THEN
    RETURN NEW;
  END IF;
  -- Companheiro de jogador cai, mas não perde as coisas.
  IF EXISTS (
    SELECT 1 FROM characters c WHERE c.id = NEW.controller_id AND c.companion_id = NEW.monster_id
  ) THEN
    RETURN NEW;
  END IF;

  bag := NEW.loot;
  IF bag IS NULL THEN
    SELECT CASE WHEN m.money > 0
        THEN jsonb_build_array(jsonb_build_object(
          'uid', 'dinheiro', 'catalog_item_id', '', 'name', 'Dinheiro', 'money', m.money))
        ELSE '[]'::jsonb END || m.loot
      INTO bag FROM monsters m WHERE m.id = NEW.monster_id;
  END IF;
  IF bag IS NULL OR jsonb_typeof(bag) <> 'array' OR jsonb_array_length(bag) = 0 THEN
    RETURN NEW;
  END IF;

  INSERT INTO battle_map_items (name, icon, x, y, is_chest, collectible, movable, chest_items)
  VALUES ('Pertences de ' || NEW.name, '🎒', NEW.pos_x, NEW.pos_y, true, true, false, bag);
  NEW.loot := '[]'::jsonb;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS drop_npc_loot ON public.combatants;
CREATE TRIGGER drop_npc_loot BEFORE UPDATE ON public.combatants
  FOR EACH ROW EXECUTE FUNCTION public.drop_npc_loot();

NOTIFY pgrst, 'reload schema';
