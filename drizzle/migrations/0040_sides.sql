-- Lados: soviético (sov), ianque e neutro. Cada escolha de Dilema conta para quem escolheu.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS sides jsonb NOT NULL DEFAULT '{}'::jsonb;
-- Lado do NPC ou monstro; vazio = nenhum. Só o mestre vê.
ALTER TABLE public.monsters ADD COLUMN IF NOT EXISTS side text NOT NULL DEFAULT '';

-- Soma num lado sem falhar com valor estragado: uma decisão nunca pode travar por causa disso.
CREATE OR REPLACE FUNCTION public.add_side(_sides jsonb, _side text, _delta integer)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT jsonb_set(
    CASE WHEN jsonb_typeof(_sides) = 'object' THEN _sides ELSE '{}'::jsonb END,
    ARRAY[_side],
    to_jsonb(greatest(0,
      CASE WHEN _sides->>_side ~ '^[0-9]{1,6}$' THEN (_sides->>_side)::integer ELSE 0 END + _delta))
  );
$$;

-- Mesma função da 0028, agora com o lado: cada um ganha o da opção em que votou.
CREATE OR REPLACE FUNCTION public.apply_dilemma(
  _dilemma uuid, _option text, _recipients uuid[], _item_to uuid
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d public.dilemmas;
  opt jsonb;
  outcome jsonb;
  has_mark boolean;
  gained integer;
  item_name text;
  clue text;
BEGIN
  SELECT * INTO d FROM public.dilemmas WHERE id = _dilemma;
  SELECT value INTO opt FROM jsonb_array_elements(d.options) WHERE value->>'id' = _option;
  IF opt IS NULL THEN RAISE EXCEPTION 'Essa opção não existe'; END IF;

  outcome := coalesce(d.outcomes->_option, '{}'::jsonb);
  has_mark := coalesce((outcome->>'mark')::boolean, false);
  gained := greatest(0, coalesce((outcome->>'money')::integer, 0));
  clue := trim(coalesce(outcome->>'clue_title', ''));
  SELECT name INTO item_name FROM public.catalog_items
    WHERE id = nullif(outcome->>'item_id', '')::uuid;
  -- Item prometido e depois apagado do catálogo: fica pendente para o mestre resolver.
  IF item_name IS NULL AND coalesce(outcome->>'item_id', '') <> '' THEN
    item_name := 'Item apagado do catálogo';
  END IF;

  -- 3 Marcas viram 1 ponto de habilidade.
  UPDATE public.characters SET
    money = money + gained,
    skill_points = skill_points + CASE WHEN has_mark THEN (marks + 1) / 3 ELSE 0 END,
    marks = CASE WHEN has_mark THEN (marks + 1) % 3 ELSE marks END
  WHERE id = ANY(_recipients);

  UPDATE public.characters c SET
    sides = public.add_side(c.sides, picked.side, 1)
  FROM (
    SELECT v.character_id, d.outcomes->v.option_id->>'side' AS side
    FROM public.dilemma_votes v WHERE v.dilemma_id = _dilemma
  ) picked
  WHERE c.id = picked.character_id AND c.id = ANY(_recipients)
    AND picked.side IN ('sov', 'ianque', 'neutro');

  IF clue <> '' THEN
    INSERT INTO public.phone_clues (headline, body, category)
    VALUES (clue, coalesce(outcome->>'clue_body', ''), '🕵️ Jejak');
  END IF;

  UPDATE public.dilemmas SET
    status = 'resolved',
    chosen_option = _option,
    resolved_at = now(),
    item_to = CASE WHEN item_name IS NULL THEN NULL ELSE _item_to END,
    item_status = CASE WHEN item_name IS NULL THEN 'none' ELSE 'pending' END,
    result = jsonb_build_object(
      'text', opt->>'text',
      'mark', has_mark,
      'money', gained,
      'item', item_name,
      'secret', coalesce(outcome->>'secret', ''),
      'clue', clue,
      -- As cores só chegam aos jogadores aqui, e só das opções que alguém escolheu.
      'sides', (
        SELECT coalesce(jsonb_object_agg(v.option_id, d.outcomes->v.option_id->>'side'), '{}'::jsonb)
        FROM (SELECT DISTINCT option_id FROM public.dilemma_votes WHERE dilemma_id = _dilemma) v
        WHERE coalesce(d.outcomes->v.option_id->>'side', '') <> ''
      )
    )
  WHERE id = _dilemma;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_dilemma(uuid, text, uuid[], uuid) FROM PUBLIC, anon, authenticated;

-- Ajuste do mestre: soma ou tira 1, sem atropelar um dilema que fecha na mesma hora.
CREATE OR REPLACE FUNCTION public.change_side(_character uuid, _side text, _delta integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _side NOT IN ('sov', 'ianque', 'neutro') THEN RAISE EXCEPTION 'Esse lado não existe'; END IF;
  UPDATE public.characters SET sides = public.add_side(sides, _side, _delta)
  WHERE id = _character;
END;
$$;
GRANT EXECUTE ON FUNCTION public.change_side(uuid, text, integer) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
