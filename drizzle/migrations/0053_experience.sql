-- XP e Encerrar cena. Totalmente idempotente.
-- Os valores de XP não ficam no banco: vêm de src/lib/xp.ts. Aqui só se guarda o que aconteceu.

-- XP acumulado dentro do nível atual.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS xp integer NOT NULL DEFAULT 0;
-- Perícia testada na rolagem (para o XP de perícia usada).
ALTER TABLE public.rolls ADD COLUMN IF NOT EXISTS skill_key text;
-- Inimigo chefe: XP maior.
ALTER TABLE public.monsters ADD COLUMN IF NOT EXISTS boss boolean NOT NULL DEFAULT false;

-- Só o mestre grava XP.
CREATE OR REPLACE FUNCTION public.protect_character_xp() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (select auth.uid()) IS NOT NULL AND NOT public.has_role((select auth.uid()), 'master') THEN
    IF (TG_OP = 'INSERT' AND NEW.xp <> 0) OR (TG_OP = 'UPDATE' AND NEW.xp IS DISTINCT FROM OLD.xp) THEN
      RAISE EXCEPTION 'XP é dado pelo mestre';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS characters_protect_xp ON public.characters;
CREATE TRIGGER characters_protect_xp BEFORE INSERT OR UPDATE ON public.characters
  FOR EACH ROW EXECUTE FUNCTION public.protect_character_xp();

-- O que rendeu XP. closed_scene nulo = ainda não contado num "Encerrar cena".
CREATE TABLE IF NOT EXISTS public.xp_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id uuid NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  kind text NOT NULL,
  ref text NOT NULL,
  label text NOT NULL DEFAULT '',
  closed_scene integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Nada se repete na mesma cena; inimigo, pista e segredo não se repetem nunca.
CREATE UNIQUE INDEX IF NOT EXISTS xp_events_open_once
  ON public.xp_events (character_id, kind, ref) WHERE closed_scene IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS xp_events_once
  ON public.xp_events (character_id, kind, ref) WHERE kind IN ('enemy', 'boss', 'clue', 'secret');

-- Uma linha por cena encerrada. O id é o número da cena: duas telas não encerram a mesma.
CREATE TABLE IF NOT EXISTS public.scene_closes (
  id integer PRIMARY KEY,
  rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.xp_events, public.scene_closes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.xp_events, public.scene_closes TO authenticated;
GRANT ALL ON public.xp_events, public.scene_closes TO service_role;
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scene_closes ENABLE ROW LEVEL SECURITY;

-- Todos leem; gravar é do mestre (encerrar e restaurar backup). Os registros automáticos vêm de gatilhos.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['xp_events', 'scene_closes'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Mesa lê" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Mesa lê" ON public.%I FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL)', t);
    EXECUTE format('DROP POLICY IF EXISTS "Mestre grava" ON public.%I', t);
    EXECUTE format('CREATE POLICY "Mestre grava" ON public.%I FOR ALL TO authenticated USING (public.has_role((select auth.uid()), ''master'')) WITH CHECK (public.has_role((select auth.uid()), ''master''))', t);
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
      AND NOT EXISTS (SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;

-- Inimigo derrubado: conta para cada personagem que está na cena.
CREATE OR REPLACE FUNCTION public.xp_on_defeat() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.kind <> 'character' AND OLD.hp_current > 0 AND NEW.hp_current <= 0
    -- Companheiro e aliado não contam; monstro dominado continua inimigo.
    AND (NEW.controller_id IS NULL OR 'Dominado' = ANY(NEW.conditions)) THEN
    INSERT INTO xp_events (character_id, kind, ref, label)
    SELECT c.id,
      CASE WHEN coalesce((SELECT m.boss FROM monsters m WHERE m.id = NEW.monster_id), false)
        THEN 'boss' ELSE 'enemy' END,
      NEW.id::text, NEW.name
    FROM combatants f JOIN characters c ON c.id = f.character_id
    WHERE f.kind = 'character' AND c.died_at IS NULL
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS xp_on_defeat ON public.combatants;
CREATE TRIGGER xp_on_defeat AFTER UPDATE ON public.combatants
  FOR EACH ROW EXECUTE FUNCTION public.xp_on_defeat();

-- Perícia usada: uma vez por cena. Linha antiga (backup restaurado) não conta.
CREATE OR REPLACE FUNCTION public.xp_on_roll() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.character_id IS NOT NULL AND coalesce(NEW.skill_key, '') <> ''
    AND NEW.created_at > now() - interval '12 hours' THEN
    INSERT INTO xp_events (character_id, kind, ref, label)
    VALUES (NEW.character_id, 'skill', NEW.skill_key, NEW.skill_key)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS xp_on_roll ON public.rolls;
CREATE TRIGGER xp_on_roll AFTER INSERT ON public.rolls
  FOR EACH ROW EXECUTE FUNCTION public.xp_on_roll();

-- Pista achada (as marcas ":extra" e ":push" não contam).
CREATE OR REPLACE FUNCTION public.xp_on_find() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.found AND array_length(string_to_array(NEW.clue_id, ':'), 1) = 2
    AND NEW.created_at > now() - interval '12 hours' THEN
    INSERT INTO xp_events (character_id, kind, ref, label)
    VALUES (NEW.character_id, 'clue', NEW.clue_id, 'Pista')
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS xp_on_find ON public.map_clue_finds;
CREATE TRIGGER xp_on_find AFTER INSERT OR UPDATE ON public.map_clue_finds
  FOR EACH ROW EXECUTE FUNCTION public.xp_on_find();

-- Segredo pessoal cumprido. Reaberto antes de encerrar a cena, o XP sai.
CREATE OR REPLACE FUNCTION public.xp_on_secret() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.done AND NOT OLD.done THEN
    INSERT INTO xp_events (character_id, kind, ref, label)
    VALUES (NEW.character_id, 'secret', md5(NEW.body), 'Segredo cumprido')
    ON CONFLICT DO NOTHING;
  ELSIF OLD.done AND NOT NEW.done AND NEW.body = OLD.body THEN
    DELETE FROM xp_events WHERE character_id = NEW.character_id AND kind = 'secret'
      AND ref = md5(OLD.body) AND closed_scene IS NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS xp_on_secret ON public.character_secrets;
CREATE TRIGGER xp_on_secret AFTER UPDATE ON public.character_secrets
  FOR EACH ROW EXECUTE FUNCTION public.xp_on_secret();

-- Ação marcante (convencer, socorrer): o aparelho anota, o mestre confere antes de valer.
CREATE OR REPLACE FUNCTION public.note_scene_action(_character uuid, _ref text, _label text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (select auth.uid()) IS NULL OR NOT public.can_edit_character(_character) THEN
    RAISE EXCEPTION 'Sem permissão';
  END IF;
  INSERT INTO xp_events (character_id, kind, ref, label)
  VALUES (_character, 'action', left(_ref, 120), left(_label, 160))
  ON CONFLICT DO NOTHING;
END $$;
REVOKE EXECUTE ON FUNCTION public.note_scene_action(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.note_scene_action(uuid, text, text) TO authenticated;

-- Encerrar cena: aplica o XP confirmado, sobe níveis e marca o que já foi contado, tudo de uma vez.
CREATE OR REPLACE FUNCTION public.close_scene(
  _scene integer, _events uuid[], _rows jsonb, _level_base integer, _level_step integer, _points integer
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  item jsonb;
  ch record;
  lvl integer;
  total integer;
  result jsonb := '[]'::jsonb;
BEGIN
  IF (select auth.uid()) IS NULL OR NOT public.has_role((select auth.uid()), 'master') THEN
    RAISE EXCEPTION 'Só o mestre encerra a cena';
  END IF;
  IF _level_base < 1 OR _level_step < 0 OR _points < 0 THEN
    RAISE EXCEPTION 'Regra de nível inválida';
  END IF;
  IF _scene <> (SELECT coalesce(max(id), 0) + 1 FROM scene_closes) THEN
    RAISE EXCEPTION 'Cena já encerrada';
  END IF;
  -- Duas telas ao mesmo tempo: a segunda para aqui, na chave repetida, e nada dela vale.
  INSERT INTO scene_closes (id) VALUES (_scene);

  FOR item IN SELECT * FROM jsonb_array_elements(_rows) LOOP
    SELECT id, name, coalesce(level, 1) AS level, xp, coalesce(skill_points, 0) AS skill_points
      INTO ch FROM characters WHERE id = (item ->> 'character_id')::uuid FOR UPDATE;
    CONTINUE WHEN NOT FOUND;
    lvl := ch.level;
    total := ch.xp + greatest(0, (item ->> 'xp')::integer);
    WHILE lvl < 100 AND total >= _level_base + _level_step * (lvl - 1) LOOP
      total := total - (_level_base + _level_step * (lvl - 1));
      lvl := lvl + 1;
    END LOOP;
    UPDATE characters SET xp = total, level = lvl,
      skill_points = ch.skill_points + (lvl - ch.level) * _points
      WHERE id = ch.id;
    result := result || jsonb_build_array(jsonb_build_object(
      'character_id', ch.id, 'name', ch.name, 'xp', greatest(0, (item ->> 'xp')::integer),
      'parts', coalesce(item -> 'parts', '[]'::jsonb),
      'level_from', ch.level, 'level_to', lvl, 'points', (lvl - ch.level) * _points));
  END LOOP;

  UPDATE scene_closes SET rows = result WHERE id = _scene;
  UPDATE xp_events SET closed_scene = _scene WHERE id = ANY(_events) AND closed_scene IS NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.close_scene(integer, uuid[], jsonb, integer, integer, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.close_scene(integer, uuid[], jsonb, integer, integer, integer) TO authenticated;

NOTIFY pgrst, 'reload schema';
