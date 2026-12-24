-- Sanidade leve: seis pontos para todos. Fichas antigas (0 a 10, sem uso) começam cheias.
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS scars text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.characters ALTER COLUMN sanity_current SET DEFAULT 6;
ALTER TABLE public.characters ALTER COLUMN sanity_max SET DEFAULT 6;
UPDATE public.characters SET sanity_current = 6, sanity_max = 6 WHERE sanity_max <> 6;

NOTIFY pgrst, 'reload schema';
