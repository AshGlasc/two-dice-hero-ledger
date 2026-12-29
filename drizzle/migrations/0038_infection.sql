-- Infecção, contaminação e ficha do inimigo revelada. Totalmente idempotente.

-- O mestre liberou os números deste inimigo para os jogadores.
ALTER TABLE public.combatants ADD COLUMN IF NOT EXISTS revealed boolean NOT NULL DEFAULT false;

-- 'base' = Nicles Base no corpo; 'none' = Sem Fungo.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS fungus text NOT NULL DEFAULT 'base';
-- Estágio da infecção: 0 = limpo, 1 a 3.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS infection smallint NOT NULL DEFAULT 0;

DO $$ BEGIN
  ALTER TABLE public.characters ADD CONSTRAINT characters_fungus_check CHECK (fungus IN ('base', 'none'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.characters ADD CONSTRAINT characters_infection_check CHECK (infection BETWEEN 0 AND 3);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Chance (0 a 100) de cada unidade entregue vir contaminada.
ALTER TABLE public.catalog_items ADD COLUMN IF NOT EXISTS taint_chance smallint NOT NULL DEFAULT 0;
ALTER TABLE public.backpack_items ADD COLUMN IF NOT EXISTS tainted boolean NOT NULL DEFAULT false;
-- 0 = sem análise, 1 = análise falhou, 2 = resultado conhecido.
ALTER TABLE public.backpack_items ADD COLUMN IF NOT EXISTS analysis smallint NOT NULL DEFAULT 0;

INSERT INTO public.catalog_items (name, category, description, survival_tag)
SELECT p.name, 'consumable', p.description, p.tag
FROM (VALUES
  ('Antifúngico', 'Ampola de vidro âmbar, sem rótulo. Queima ao entrar e cala o zumbido.', 'Antifúngico'),
  ('Nicles Base', 'Cápsula selada com um fio branco dentro. O fio se mexe quando alguém fala perto.', 'Nicles Base')
) AS p(name, description, tag)
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items c WHERE c.survival_tag = p.tag);

NOTIFY pgrst, 'reload schema';
