-- Ferimentos dos inimigos em cena; os dos personagens ficam em body_parts.
ALTER TABLE public.combatants ADD COLUMN IF NOT EXISTS wounds jsonb NOT NULL DEFAULT '{}'::jsonb;

NOTIFY pgrst, 'reload schema';
