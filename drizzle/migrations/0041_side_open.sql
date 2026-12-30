-- Lado aparente: a mesa vê o lado do NPC. Falso = segredo até alguém tentar Convencer.
ALTER TABLE public.monsters ADD COLUMN IF NOT EXISTS side_open boolean NOT NULL DEFAULT false;

NOTIFY pgrst, 'reload schema';
