ALTER TABLE public.monsters ADD COLUMN IF NOT EXISTS side_open boolean NOT NULL DEFAULT false;

NOTIFY pgrst, 'reload schema';