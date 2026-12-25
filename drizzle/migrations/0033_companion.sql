-- Companheiro: a criatura ou o NPC que acompanha o personagem (liberado no nível 5).
ALTER TABLE public.characters
  ADD COLUMN IF NOT EXISTS companion_id uuid REFERENCES public.monsters(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';
