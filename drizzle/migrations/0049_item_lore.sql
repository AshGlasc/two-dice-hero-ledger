-- Reconhecer itens com Enciclopédia: a dificuldade fica no item do catálogo e o que cada
-- personagem já sabe (ou já tentou) fica na ficha.
ALTER TABLE public.catalog_items ADD COLUMN IF NOT EXISTS lore_level text NOT NULL DEFAULT '';
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS known_items jsonb NOT NULL DEFAULT '{}'::jsonb;

NOTIFY pgrst, 'reload schema';
