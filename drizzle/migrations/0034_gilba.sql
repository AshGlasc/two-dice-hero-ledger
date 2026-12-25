-- Gilba, a baleia-tigre do Pantanal: NPC pronta no Bestiário. Retrato em public/gilba.jpg.
-- Idempotente: não duplica nem sobrescreve uma Gilba que já exista.
INSERT INTO public.monsters (name, former_life, avatar_url, description, abilities, hp_max, defense, attack_bonus, initiative_bonus, fisico, motor, intelecto, psique, armor_head, armor_torso, armor_arms, armor_legs, money, body_type, body_parts, attacks)
SELECT
  'Gilba',
  'Nunca foi gente. Sempre foi a Gilba, a dona do Pantanal',
  '/gilba.jpg',
  'Dona do Pantanal: colecionadora de aura
Aparência: baleia colossal, com pelagem laranja e listras pretas de tigre asiático. Cabeça avantajada, olhos alinhados na frente do rosto, cílios longos e um único dente apontado para a frente. Usa uma flor de vitória-régia na cabeça e um colar de flores do Pantanal
Jeito: vaidosa, elegante e cheia de amor-próprio. Para diante do reflexo e se admira. Adora sair da água para passear
Como fala: calma e charmosa, chama todo mundo de "meu bem" e espera um elogio de volta
O que quer: farmar aura, ser admirada e jantar bem. Come de tudo, prefere carne, caça sapos gulosos e sapos-cururu e belisca plantas do pântano
Segredo (mestre): usa o Claude debaixo da água para tirar dúvidas e pedir elogios',
  'Dona das duas águas: respira e anda dentro e fora da água, sem penalidade.

Farmar aura: se passar um turno inteiro no pântano só se admirando, recupera 5 PV.

Amor-próprio: elogio sincero dá +2 para Convencer a Gilba. Insulto faz ela atacar quem falou.

Estômago de cururu: é imune a veneno de sapo.

Segredo (mestre), Consulta ao Claude: uma vez por cena, debaixo da água, pergunta algo ao Claude e descobre uma informação.',
  90,
  9,
  5,
  1,
  10,
  3,
  6,
  9,
  1,
  3,
  1,
  1,
  0,
  'whale',
  ARRAY['Cabeça', 'Tronco', 'Patas dianteiras', 'Patas traseiras', 'Cauda'],
  '[{"name":"Dente Único","damageFormula":"2d6+3","range":1,"description":"Avança com o dente para a frente."},{"name":"Rabada de Maré","damageFormula":"1d6+2","range":2,"resistanceType":"Esquiva","effectCondition":"knocked_down","durationRounds":2,"description":"A cauda varre a água e derruba."},{"name":"Presença de Aura","damageFormula":"1d6","range":5,"reach":"distancia","resistanceType":"Vontade","damageType":"Mental","effectCondition":"hesitant","durationRounds":2,"description":"Tanta aura que o alvo hesita."}]'
WHERE NOT EXISTS (SELECT 1 FROM public.monsters WHERE name = 'Gilba');
