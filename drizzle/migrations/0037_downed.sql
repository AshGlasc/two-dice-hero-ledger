-- Personagem em 0 PV fica caído com prazo; passou o prazo, morre. Totalmente idempotente.

-- {until, part, cause, tried, dead}. until = última rodada em que ainda dá para salvar
-- (null fora de combate). NULL = de pé.
ALTER TABLE public.combatants ADD COLUMN IF NOT EXISTS downed jsonb;
-- Morte permanente; só o mestre desfaz.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS died_at timestamptz;

-- Fica no banco para valer em qualquer jeito de perder PV: golpe, sangramento, esforço ou o mestre.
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
  -- Morto não levanta com cura nem descanso.
  IF coalesce(OLD.downed ->> 'dead', '') = 'true' AND NEW.downed IS NOT DISTINCT FROM OLD.downed THEN
    NEW.hp_current := 0;
    RETURN NEW;
  END IF;
  IF coalesce(NEW.hp_current, 1) > 0 THEN
    NEW.downed := NULL;
  ELSIF coalesce(OLD.hp_current, 1) > 0 AND NEW.downed IS NOT DISTINCT FROM OLD.downed THEN
    SELECT s.round INTO now_round FROM combat_state s WHERE s.id = 1 AND s.active;
    NEW.downed := jsonb_build_object(
      'until', now_round + 3,
      'part', 'tronco',
      'cause', CASE
        WHEN 'Infectado' = ANY(NEW.conditions) THEN 'fungo'
        WHEN 'Em chamas' = ANY(NEW.conditions) THEN 'queimadura'
        ELSE 'comum' END);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS mark_downed ON public.combatants;
CREATE TRIGGER mark_downed BEFORE UPDATE ON public.combatants
  FOR EACH ROW EXECUTE FUNCTION public.mark_downed();

NOTIFY pgrst, 'reload schema';
