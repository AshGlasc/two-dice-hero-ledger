-- Melhorias de armas: até duas por arma, instaladas a partir da mochila. As de fungo só aparecem
-- para entrega depois que o mestre libera. Totalmente idempotente.
ALTER TABLE public.weapons ADD COLUMN IF NOT EXISTS mods text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.catalog_items ADD COLUMN IF NOT EXISTS mod_key text NOT NULL DEFAULT '';
ALTER TABLE public.backpack_items ADD COLUMN IF NOT EXISTS mod_key text NOT NULL DEFAULT '';
ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS fungus_unlocked boolean NOT NULL DEFAULT false;

INSERT INTO public.catalog_items (name, category, description, mod_key)
SELECT p.name, 'equipment', p.description, p.mod_key
FROM (VALUES
  ('Empunhadura Neural', 'Placa fina que lê o pulso e corrige a mão antes do erro. Efeito: +1 para acertar. Serve em qualquer arma.', 'neural'),
  ('Fio Monomolecular', 'Uma linha que quase não existe. Não passe o dedo para conferir. Efeito: +1 de dano. Serve em armas corpo a corpo.', 'fio'),
  ('Balística Adaptativa', 'Munição comum, trajetória corrigida no ar. A Halvorsen nega que exista. Efeito: crítico com 11 ou 12, e o crítico causa +3. Serve em armas de fogo.', 'balistica'),
  ('Mira Óptica Halvorsen', 'Lente de segurança privada. O número de série ainda responde a alguém. Efeito: +3 casas de alcance. Serve em armas de fogo.', 'mira'),
  ('Pente Estendido', 'Peça de oficina de fundo de quintal. Encaixa com um tapa. Efeito: +50% de munição. Serve em armas com munição.', 'pente'),
  ('Supressor', 'Tubo preto e pesado. Quem ouve acha que foi uma porta. Efeito: a arma fica Silenciosa. Serve em armas de fogo.', 'supressor'),
  ('Micélio Faminto', 'Fios brancos que se fecham no metal. Eles puxam na direção do ferimento. Efeito: +2 de dano. Serve em qualquer arma.', 'micelio'),
  ('Esporos', 'Um pó que não cai no chão. Fica parado no ar, esperando alguém respirar. Efeito: quem é atingido fica Infectado por 2 rodadas. Serve em qualquer arma.', 'esporos'),
  ('Raiz Viva', 'Ela cresce em volta dos dedos. Soltar é uma decisão dos dois. Efeito: a arma não cai da mão. Serve em qualquer arma.', 'raiz')
) AS p(name, description, mod_key)
WHERE NOT EXISTS (SELECT 1 FROM public.catalog_items c WHERE c.mod_key = p.mod_key);

NOTIFY pgrst, 'reload schema';
