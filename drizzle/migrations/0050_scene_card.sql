-- Cartão de cena: o lugar montado pelo mestre aparece em tela cheia nos aparelhos dos jogadores.
ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS scene_card jsonb;

NOTIFY pgrst, 'reload schema';
