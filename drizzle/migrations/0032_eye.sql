-- Olho da Matriz: relógio de 0 a 6 da mesa inteira.
ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS eye_level integer NOT NULL DEFAULT 0;
INSERT INTO public.app_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
