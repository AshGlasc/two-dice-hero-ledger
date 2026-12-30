-- Árvore do fungo e versões fúngicas de itens comuns. Totalmente idempotente.

-- Melhorias despertas no corpo do personagem (chaves de src/lib/fungus-tree.ts).
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS fungus_perks text[] NOT NULL DEFAULT '{}';
-- Casca Viva: já aguentou o golpe dela neste combate.
ALTER TABLE public.combatants ADD COLUMN IF NOT EXISTS shell_used boolean NOT NULL DEFAULT false;
-- Item com fungo por dentro: não reage num corpo sem fungo.
ALTER TABLE public.catalog_items ADD COLUMN IF NOT EXISTS fungal boolean NOT NULL DEFAULT false;
ALTER TABLE public.backpack_items ADD COLUMN IF NOT EXISTS fungal boolean NOT NULL DEFAULT false;

INSERT INTO public.catalog_items
  (name, category, description, hand_slot, damage, range, skill_key, traits, mod_key,
   heal_hp, restore_energy, survival_tag, armor_part, armor_reduction, skill_bonuses, taint_chance, fungal)
SELECT p.name, p.category, p.description, p.hand, p.damage, p.range, p.skill, p.traits, p.mod_key,
  p.heal, p.energy, p.tag, p.part, p.armor, p.bonuses, p.taint, true
FROM (VALUES
  ('Curativo de Micélio', 'consumable', 'Gaze úmida, morna. Os fios procuram o corte sozinhos.',
    'none', NULL, 0, NULL, '{}'::text[], '', 6, 0, '', '', 0, '{}'::jsonb, 10),
  ('Ração de Micélio', 'consumable', 'Bloco pálido, sem cheiro. Uma fatia enche o dia inteiro.',
    'none', NULL, 0, NULL, '{}'::text[], '', 0, 3, 'Ração', '', 0, '{}'::jsonb, 10),
  ('Rádio de Micélio', 'equipment', 'Sem pilha e sem antena. Chia mais alto quando alguém mente perto.',
    'none', NULL, 0, NULL, '{}'::text[], '', 0, 0, '', '', 0, '{"percepcao": 1, "empatia": 1}'::jsonb, 0),
  ('Colete de Micélio', 'equipment', 'Placas de casca prensada. Respira junto com quem veste.',
    'none', NULL, 0, NULL, '{}'::text[], '', 0, 0, '', 'torso', 3, '{}'::jsonb, 0),
  ('Parang de Micélio', 'weapon', 'Facão de mato com a lâmina rajada de branco. Corta antes do pulso terminar o gesto.',
    'right', '1d6+2', 1, 'ferramenta_fisica', '{corpo,lamina}'::text[], 'micelio', 0, 0, '', '', 0, '{}'::jsonb, 0)
) AS p(name, category, description, hand, damage, range, skill, traits, mod_key,
  heal, energy, tag, part, armor, bonuses, taint)
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items c WHERE c.name = p.name);

NOTIFY pgrst, 'reload schema';
