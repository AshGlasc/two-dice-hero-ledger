-- Características das armas (tipo, lâmina, crítico 11+...) e as armas novas do catálogo.
-- Totalmente idempotente. Arma sem características continua valendo: o app deduz pelo nome e alcance.
ALTER TABLE public.weapons ADD COLUMN IF NOT EXISTS traits text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.catalog_items ADD COLUMN IF NOT EXISTS traits text[] NOT NULL DEFAULT '{}';

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, traits)
SELECT 'Kris', 'weapon', 'Punhal javanês de lâmina ondulada. Dizem que cada curva guarda um juramento.', 'right', '1d6+1', 1, NULL, 0, 'ferramenta_fisica', ARRAY['corpo', 'lamina', 'critico']
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Kris');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, traits)
SELECT 'Karambit', 'weapon', 'Lâmina curta em forma de garra, presa ao dedo por um anel.', 'right', '1d6', 1, NULL, 0, 'ferramenta_fisica', ARRAY['corpo', 'lamina', 'corte_facil']
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Karambit');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, traits)
SELECT 'Parang', 'weapon', 'Facão de mata, pesado na ponta. Abre trilha e abre gente.', 'right', '1d6+2', 1, NULL, 0, 'ferramenta_fisica', ARRAY['corpo', 'lamina']
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Parang');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, traits)
SELECT 'Celurit', 'weapon', 'Foice de Madura. A curva engancha a perna de quem tenta correr.', 'right', '1d6+1', 1, NULL, 0, 'ferramenta_fisica', ARRAY['corpo', 'lamina', 'rasteira_facil']
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Celurit');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, traits)
SELECT 'Tombak', 'weapon', 'Lança de cabo longo, tirada da parede de algum museu ou de algum avô.', 'two_hands', '1d6+2', 2, NULL, 0, 'ferramenta_fisica', ARRAY['corpo']
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Tombak');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, traits)
SELECT 'Zarabatana', 'weapon', 'Tubo de bambu e dardos finos. Quem é atingido procura um mosquito.', 'two_hands', '1d4', 4, 'Dardos', 10, 'coordenacao_motora', ARRAY['distancia', 'silenciosa']
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Zarabatana');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, traits)
SELECT 'Submetralhadora', 'weapon', 'Arma curta de segurança privada, com a numeração raspada.', 'two_hands', '2d6', 4, 'Balas 9mm', 15, 'coordenacao_motora', ARRAY['fogo', 'automatica']
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Submetralhadora');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, traits)
SELECT 'Fuzil de Caça', 'weapon', 'Ferrolho e luneta velha. Um tiro por vez, sem pressa.', 'two_hands', '2d6+2', 8, 'Balas de fuzil', 5, 'coordenacao_motora', ARRAY['fogo', 'critico']
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Fuzil de Caça');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, traits)
SELECT 'Taser da Corporação', 'weapon', 'Plástico cinza, etiqueta de patrimônio e duas cargas.', 'right', '1d4', 2, 'Cargas', 2, 'coordenacao_motora', ARRAY['distancia', 'atordoa']
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Taser da Corporação');

NOTIFY pgrst, 'reload schema';
