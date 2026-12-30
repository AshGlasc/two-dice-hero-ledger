-- Árvore humana: a chave do talento aparece uma vez por nível (src/lib/talents.ts). Idempotente.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS talents text[] NOT NULL DEFAULT '{}';

NOTIFY pgrst, 'reload schema';
