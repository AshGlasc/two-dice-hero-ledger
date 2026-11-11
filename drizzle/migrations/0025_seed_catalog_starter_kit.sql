-- Kit de Itens Base Genéricos para o Catálogo (Armas, Munições, Sobrevivência, Ferramentas e Proteção)
-- Totalmente idempotente

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Faca de Combate', 'weapon', 'Lâmina militar afiada e confiável para combate próximo ou corte utilitário.', 'right', '1d6+1', 1, NULL, NULL, 'ferramenta_fisica', 'Arma Improvisada', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Faca de Combate');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Barra de Ferro / Pé de Cabra', 'weapon', 'Pesada e sólida. Excelente tanto para desferir golpes contundentes quanto para forçar portas e caixotes.', 'two_hands', '1d6+2', 1, NULL, NULL, 'ferramenta_fisica', 'Ferramenta de Entrada', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Barra de Ferro / Pé de Cabra');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Taco de Madeira', 'weapon', 'Madeira maciça com empunhadura gasta. Fácil de manejar.', 'right', '1d6', 1, NULL, NULL, 'ferramenta_fisica', 'Arma Improvisada', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Taco de Madeira');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Revólver .38 Simples', 'weapon', 'Revólver confiável de ação dupla. Não engasga com facilidade.', 'right', '2d6', 4, 'Balas .38', 6, 'coordenacao_motora', '', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Revólver .38 Simples');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Pistola 9mm Básica', 'weapon', 'Pistola semiautomática de porte compacto e disparo rápido.', 'right', '2d6', 5, 'Balas 9mm', 12, 'coordenacao_motora', '', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Pistola 9mm Básica');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Espingarda Calibre 12', 'weapon', 'Potência devastadora a curta distância, capaz de derrubar ou repelir alvos.', 'two_hands', '3d6', 3, 'Cartuchos Cal. 12', 4, 'coordenacao_motora', '', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Espingarda Calibre 12');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Caixa de Balas .38', 'consumable', 'Munição padrão para revólveres calibre .38.', '', NULL, NULL, NULL, 12, NULL, '', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Caixa de Balas .38');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Caixa de Balas 9mm', 'consumable', 'Munição encamisada padrão 9x19mm.', '', NULL, NULL, NULL, 15, NULL, '', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Caixa de Balas 9mm');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Cartuchos Cal. 12', 'consumable', 'Cartuchos com balins de chumbo pesados para espingardas.', '', NULL, NULL, NULL, 8, NULL, '', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Cartuchos Cal. 12');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Bandagem Esterilizada', 'consumable', 'Faixa limpa com antisséptico para estancar sangramentos e proteger feridas.', '', NULL, NULL, NULL, NULL, NULL, 'Primeiros Socorros', 3, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Bandagem Esterilizada');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Kit de Primeiros Socorros', 'consumable', 'Maleta com gaze, suturas rápidas, torniquete e álcool iodado.', '', NULL, NULL, NULL, NULL, NULL, 'Primeiros Socorros', 6, 2, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Kit de Primeiros Socorros');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Analgésico', 'consumable', 'Comprimidos fortes que aliviam a dor temporariamente e estabilizam o corpo.', '', NULL, NULL, NULL, NULL, NULL, 'Primeiros Socorros', 0, 3, 2, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Analgésico');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Garrafa d''Água', 'consumable', 'Água potável mineral (tag Hidratação: sacia a sede e recupera o vigor).', '', NULL, NULL, NULL, NULL, NULL, 'Hidratação', 0, 1, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Garrafa d''Água');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Ração Enlatada', 'consumable', 'Carne e vegetais preservados (tag Ração: sacia a fome e nutre o personagem).', '', NULL, NULL, NULL, NULL, NULL, 'Ração', 0, 2, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Ração Enlatada');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Café Quente', 'consumable', 'Café forte e quente que revigora a mente e restabelece a energia.', '', NULL, NULL, NULL, NULL, NULL, 'Hidratação', 0, 4, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Café Quente');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Lanterna Tática', 'equipment', 'Facho concentrado de alta intensidade para explorar ambientes escuros.', 'right', NULL, NULL, NULL, NULL, NULL, 'Fonte de Luz / Fogo', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Lanterna Tática');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Isqueiro & Fósforos', 'equipment', 'Pequena fonte de fogo confiável para queimar materiais ou iluminar de perto.', '', NULL, NULL, NULL, NULL, NULL, 'Fonte de Luz / Fogo', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Isqueiro & Fósforos');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction, skill_bonuses)
SELECT 'Jogo de Gazuas (Lockpick)', 'equipment', 'Hastes metálicas de precisão para violar fechaduras simples (+1 Mão Leve).', '', NULL, NULL, NULL, NULL, NULL, 'Ferramenta de Entrada', 0, 0, 0, '', 0, '{"mao_leve": 1}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Jogo de Gazuas (Lockpick)');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Gravador de Fita Cassete', 'equipment', 'Dispositivo portátil de áudio com microfone para registrar depoimentos e pistas.', '', NULL, NULL, NULL, NULL, NULL, 'Sinalização / Comunicação', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Gravador de Fita Cassete');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Caderno com Caneta', 'equipment', 'Bloco de notas resistente para registrar pistas, códigos e nomes investigados.', '', NULL, NULL, NULL, NULL, NULL, '', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Caderno com Caneta');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Corda (10m)', 'equipment', 'Corda resistente de nylon para escalada, amarração ou descida de poços.', '', NULL, NULL, NULL, NULL, NULL, 'Ferramenta de Entrada', 0, 0, 0, '', 0
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Corda (10m)');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Colete Balístico Leve', 'equipment', 'Camada de kevlar reforçado para proteção contra estilhaços e tiros leves.', '', NULL, NULL, NULL, NULL, NULL, '', 0, 0, 0, 'torso', 2
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Colete Balístico Leve');

INSERT INTO public.catalog_items (name, category, description, hand_slot, damage, range, ammo, uses_max, skill_key, survival_tag, heal_hp, restore_energy, temp_shield, armor_part, armor_reduction)
SELECT 'Jaqueta de Couro Pesada', 'equipment', 'Couro grosso resistente a cortes, arranhões e mordidas.', '', NULL, NULL, NULL, NULL, NULL, '', 0, 0, 0, 'torso', 1
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE name = 'Jaqueta de Couro Pesada');

