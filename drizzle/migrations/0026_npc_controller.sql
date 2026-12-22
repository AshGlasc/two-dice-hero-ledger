-- NPC em combate pode ser entregue a um jogador: ele move e ataca com o NPC na vez dele.
ALTER TABLE public.combatants
  ADD COLUMN IF NOT EXISTS controller_id uuid REFERENCES public.characters(id) ON DELETE SET NULL;
