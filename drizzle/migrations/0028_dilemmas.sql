-- Dilemas: decisões enviadas pelo mestre, com recompensa na hora e preço para cobrar depois.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS marks integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.dilemmas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  situation text NOT NULL,
  -- null = a mesa toda vota
  character_id uuid REFERENCES public.characters(id) ON DELETE CASCADE,
  -- o que o jogador vê: [{id, text, skill_key, skill_min}]
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- só o mestre vê: {<id da opção>: {mark, money, item_id, secret, clue_title, clue_body, price}}
  outcomes jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft',
  chosen_option text,
  -- o que foi entregue, já sem o preço
  result jsonb,
  item_status text NOT NULL DEFAULT 'none',
  item_to uuid REFERENCES public.characters(id) ON DELETE SET NULL,
  price_done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.dilemma_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dilemma_id uuid NOT NULL REFERENCES public.dilemmas(id) ON DELETE CASCADE,
  character_id uuid NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  option_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dilemma_id, character_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.dilemmas, public.dilemma_votes TO anon, authenticated;
GRANT ALL ON public.dilemmas, public.dilemma_votes TO service_role;
ALTER TABLE public.dilemmas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dilemma_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Mesa aberta: dilemas" ON public.dilemmas;
CREATE POLICY "Mesa aberta: dilemas" ON public.dilemmas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "Mesa aberta: votos de dilema" ON public.dilemma_votes;
CREATE POLICY "Mesa aberta: votos de dilema" ON public.dilemma_votes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.dilemmas REPLICA IDENTITY FULL;
ALTER TABLE public.dilemma_votes REPLICA IDENTITY FULL;

-- Fecha o dilema e entrega tudo de uma vez. Uso interno: quem chama já travou a linha.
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
      'clue', clue
    )
  WHERE id = _dilemma;
END;
$$;
REVOKE ALL ON FUNCTION public.apply_dilemma(uuid, text, uuid[], uuid) FROM PUBLIC, anon, authenticated;

-- O jogador escolhe. Dilema individual resolve na hora; o da mesa guarda o voto (dá para trocar).
CREATE OR REPLACE FUNCTION public.answer_dilemma(_dilemma uuid, _character uuid, _option text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d public.dilemmas;
BEGIN
  SELECT * INTO d FROM public.dilemmas WHERE id = _dilemma FOR UPDATE;
  IF NOT FOUND OR d.status <> 'open' THEN RAISE EXCEPTION 'Essa decisão já foi encerrada'; END IF;
  IF d.character_id IS NOT NULL AND d.character_id <> _character THEN
    RAISE EXCEPTION 'Essa decisão é de outro personagem';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(d.options) WHERE value->>'id' = _option) THEN
    RAISE EXCEPTION 'Essa opção não existe';
  END IF;

  INSERT INTO public.dilemma_votes (dilemma_id, character_id, option_id)
  VALUES (_dilemma, _character, _option)
  ON CONFLICT (dilemma_id, character_id) DO UPDATE SET option_id = excluded.option_id;

  IF d.character_id IS NOT NULL THEN
    PERFORM public.apply_dilemma(_dilemma, _option, ARRAY[_character], _character);
  END IF;
END;
$$;
GRANT EXECUTE ON FUNCTION public.answer_dilemma(uuid, uuid, text) TO anon, authenticated;

-- O mestre fecha a votação da mesa. Todos que votaram recebem; o item vai para uma pessoa só.
CREATE OR REPLACE FUNCTION public.close_dilemma(_dilemma uuid, _option text, _item_to uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d public.dilemmas;
  voters uuid[];
BEGIN
  SELECT * INTO d FROM public.dilemmas WHERE id = _dilemma FOR UPDATE;
  IF NOT FOUND OR d.status <> 'open' THEN RAISE EXCEPTION 'Essa decisão já foi encerrada'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.dilemma_votes WHERE dilemma_id = _dilemma AND option_id = _option
  ) THEN
    RAISE EXCEPTION 'Ninguém votou nessa opção';
  END IF;
  SELECT array_agg(character_id ORDER BY created_at) INTO voters
    FROM public.dilemma_votes WHERE dilemma_id = _dilemma;
  PERFORM public.apply_dilemma(_dilemma, _option, voters,
    CASE WHEN _item_to = ANY(voters) THEN _item_to ELSE voters[1] END);
END;
$$;
GRANT EXECUTE ON FUNCTION public.close_dilemma(uuid, text, uuid) TO anon, authenticated;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'dilemmas') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.dilemmas;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'dilemma_votes') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.dilemma_votes;
  END IF;
END $$;
