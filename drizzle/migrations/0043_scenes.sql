-- Cena do mestre: mapa guardado que também traz NPCs, dilemas, texto de leitura e notícia.
-- Nulo = só um mapa guardado.
ALTER TABLE public.map_layouts ADD COLUMN IF NOT EXISTS scene jsonb;

-- Monta a cena de uma vez: ou troca tudo, ou nada muda. O mapa vem primeiro, para a névoa nova
-- chegar aos jogadores antes dos NPCs escondidos nela.
CREATE OR REPLACE FUNCTION public.mount_scene(
  _map jsonb, _items jsonb, _npcs jsonb, _moves jsonb, _weapon_moves jsonb, _dilemmas jsonb
) RETURNS void
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role((select auth.uid()), 'master') THEN
    RAISE EXCEPTION 'Só o mestre monta cenas.';
  END IF;
  -- Uma montagem por vez, e nenhuma durante um combate.
  PERFORM pg_advisory_xact_lock(420043);
  PERFORM 1 FROM combat_state WHERE id = 1 FOR UPDATE;
  IF EXISTS (SELECT 1 FROM combat_state WHERE id = 1 AND active) THEN
    RAISE EXCEPTION 'Há um combate em andamento. A cena espera o fim dele.';
  END IF;

  INSERT INTO battle_map (id, cols, rows, background_url, terrain, tile_images, fog, clue_points, gm_tile_notes, updated_at)
  VALUES (1, (_map->>'cols')::integer, (_map->>'rows')::integer, coalesce(_map->>'background_url', ''),
    coalesce(_map->'terrain', '{}'), coalesce(_map->'tile_images', '{}'), coalesce(_map->'fog', '{}'),
    coalesce(_map->'clue_points', '{}'), coalesce(_map->'gm_tile_notes', '{}'), now())
  ON CONFLICT (id) DO UPDATE SET
    cols = EXCLUDED.cols, rows = EXCLUDED.rows, background_url = EXCLUDED.background_url,
    terrain = EXCLUDED.terrain, tile_images = EXCLUDED.tile_images, fog = EXCLUDED.fog,
    clue_points = EXCLUDED.clue_points, gm_tile_notes = EXCLUDED.gm_tile_notes,
    updated_at = EXCLUDED.updated_at;

  -- Arma derrubada continua no chão: ela é da ficha de alguém, não da cena.
  DELETE FROM battle_map_items WHERE weapon_id IS NULL;
  UPDATE battle_map_items b SET x = m.x, y = m.y
    FROM jsonb_to_recordset(_weapon_moves) AS m(id uuid, x integer, y integer) WHERE b.id = m.id;
  INSERT INTO battle_map_items (name, icon, image_url, x, y, is_chest, chest_items, collectible, movable,
    hand_slot, collection_difficulty, collection_skill_key, catalog_item_id)
  SELECT i.name, coalesce(i.icon, '📦'), coalesce(i.image_url, ''), i.x, i.y, coalesce(i.is_chest, false),
    coalesce(i.chest_items, '[]'), coalesce(i.collectible, true), coalesce(i.movable, false),
    coalesce(i.hand_slot, 'none'), i.collection_difficulty, i.collection_skill_key,
    (SELECT c.id FROM catalog_items c WHERE c.id = i.catalog_item_id)
  FROM jsonb_to_recordset(_items) AS i(name text, icon text, image_url text, x integer, y integer,
    is_chest boolean, chest_items jsonb, collectible boolean, movable boolean, hand_slot text,
    collection_difficulty integer, collection_skill_key text, catalog_item_id uuid);

  -- Companheiro e aliado de jogador ficam.
  DELETE FROM combatants WHERE kind = 'monster' AND controller_id IS NULL;
  INSERT INTO combatants (kind, monster_id, name, hp_current, hp_max, defense, attack_bonus,
    initiative_bonus, pos_x, pos_y)
  SELECT 'monster', n.monster_id, n.name, n.hp_max, n.hp_max, n.defense, n.attack_bonus,
    n.initiative_bonus, n.pos_x, n.pos_y
  FROM jsonb_to_recordset(_npcs) AS n(monster_id uuid, name text, hp_max integer, defense integer,
    attack_bonus integer, initiative_bonus integer, pos_x integer, pos_y integer);
  UPDATE combatants c SET pos_x = m.pos_x, pos_y = m.pos_y
    FROM jsonb_to_recordset(_moves) AS m(id uuid, pos_x integer, pos_y integer) WHERE c.id = m.id;

  -- Dilema volta só como rascunho e nunca em dobro.
  INSERT INTO dilemmas (id, situation, character_id, options, outcomes, status)
  SELECT d.id, d.situation, (SELECT c.id FROM characters c WHERE c.id = d.character_id),
    coalesce(d.options, '[]'), coalesce(d.outcomes, '{}'), 'draft'
  FROM jsonb_to_recordset(_dilemmas) AS d(id uuid, situation text, character_id uuid, options jsonb, outcomes jsonb)
  WHERE NOT EXISTS (SELECT 1 FROM dilemmas old WHERE old.situation = d.situation)
  ON CONFLICT (id) DO NOTHING;
END;
$$;
-- Só o mestre monta: as travas da 0041 valem dentro da função, e aqui ela já recusa cedo.
REVOKE EXECUTE ON FUNCTION public.mount_scene(jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mount_scene(jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
