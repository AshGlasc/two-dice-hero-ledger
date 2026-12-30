-- Tipo e traços do monstro, e o estágio Monstro da infecção. Totalmente idempotente.

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'monsters' AND column_name = 'nature'
  ) THEN
    ALTER TABLE public.monsters ADD COLUMN nature text NOT NULL DEFAULT 'human';
    -- Palpite para quem já existe; o mestre corrige na ficha.
    UPDATE public.monsters SET nature = 'animal' WHERE body_type IN ('insect', 'whale');
    UPDATE public.monsters SET nature = 'fungal' WHERE attacks LIKE '%"infected"%';
  END IF;
END $$;
DO $$ BEGIN
  ALTER TABLE public.monsters ADD CONSTRAINT monsters_nature_check CHECK (nature IN ('human', 'animal', 'fungal'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Chaves dos traços prontos e textos livres do mestre.
ALTER TABLE public.monsters ADD COLUMN IF NOT EXISTS traits text[] NOT NULL DEFAULT '{}';

-- 1 a 3 = contaminação inicial, parcial e total; 4 = monstro, sem volta pelo antifúngico.
ALTER TABLE public.characters DROP CONSTRAINT IF EXISTS characters_infection_check;
ALTER TABLE public.characters ADD CONSTRAINT characters_infection_check CHECK (infection BETWEEN 0 AND 4);

-- Refaz o gatilho da 0037. Duas mudanças: só o golpe de um inimigo fúngico dá a causa 'fungo', e
-- gravação atrasada de outro aparelho não desfaz a morte nem devolve ao mapa o corpo que levantou.
CREATE OR REPLACE FUNCTION public.mark_downed()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  now_round integer;
BEGIN
  IF NEW.kind <> 'character' THEN
    RETURN NEW;
  END IF;
  -- Morto só volta por ordem explícita do mestre: PV acima de 0 e sem o estado de caído.
  IF coalesce(OLD.downed ->> 'dead', '') = 'true'
    AND NOT (coalesce(NEW.hp_current, 0) > 0 AND NEW.downed IS NULL) THEN
    NEW.hp_current := 0;
    NEW.downed := OLD.downed;
    IF OLD.downed ->> 'cause' = 'fungo' AND OLD.pos_x IS NULL THEN
      NEW.pos_x := NULL;
      NEW.pos_y := NULL;
    END IF;
    RETURN NEW;
  END IF;
  IF coalesce(NEW.hp_current, 1) > 0 THEN
    NEW.downed := NULL;
  ELSIF coalesce(OLD.hp_current, 1) > 0 AND NEW.downed IS NOT DISTINCT FROM OLD.downed THEN
    SELECT s.round INTO now_round FROM combat_state s WHERE s.id = 1 AND s.active;
    NEW.downed := jsonb_build_object(
      'until', now_round + 3,
      'part', 'tronco',
      'cause', CASE WHEN 'Em chamas' = ANY(NEW.conditions) THEN 'queimadura' ELSE 'comum' END);
  END IF;
  RETURN NEW;
END;
$$;

NOTIFY pgrst, 'reload schema';
