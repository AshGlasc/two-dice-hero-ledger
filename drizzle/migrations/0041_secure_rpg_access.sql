DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role' AND typnamespace = 'public'::regnamespace) THEN
    CREATE TYPE public.app_role AS ENUM ('master', 'player');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Usuário lê próprias funções" ON public.user_roles;
CREATE POLICY "Usuário lê próprias funções" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS owner_id uuid;
ALTER TABLE public.characters ADD COLUMN IF NOT EXISTS auth_user_id uuid;
ALTER TABLE public.characters ALTER COLUMN owner_id SET DEFAULT auth.uid();
CREATE INDEX IF NOT EXISTS characters_owner_id_idx ON public.characters (owner_id);
CREATE INDEX IF NOT EXISTS characters_auth_user_id_idx ON public.characters (auth_user_id);
ALTER TABLE public.app_settings ADD COLUMN IF NOT EXISTS master_user_id uuid;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_edit_character(_character_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role((select auth.uid()), 'master') OR EXISTS (
    SELECT 1 FROM public.characters c
    WHERE c.id = _character_id
      AND (c.owner_id = (select auth.uid()) OR c.auth_user_id = (select auth.uid()))
  );
$$;
REVOKE EXECUTE ON FUNCTION public.can_edit_character(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_edit_character(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_edit_combatant(_character_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role((select auth.uid()), 'master')
    OR (_character_id IS NOT NULL AND public.can_edit_character(_character_id));
$$;
REVOKE EXECUTE ON FUNCTION public.can_edit_combatant(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_edit_combatant(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.protect_character_security()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (select auth.uid()) IS NOT NULL AND NOT public.has_role((select auth.uid()), 'master') THEN
    IF NEW.owner_id IS DISTINCT FROM OLD.owner_id
      OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
      OR NEW.pin_hash IS DISTINCT FROM OLD.pin_hash
      OR NEW.pin_salt IS DISTINCT FROM OLD.pin_salt THEN
      RAISE EXCEPTION 'Acesso de ficha só pode ser alterado pelo servidor ou pelo mestre';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS characters_protect_security ON public.characters;
CREATE TRIGGER characters_protect_security
  BEFORE UPDATE ON public.characters
  FOR EACH ROW EXECUTE FUNCTION public.protect_character_security();

DROP POLICY IF EXISTS "Mesa aberta: ler personagens" ON public.characters;
DROP POLICY IF EXISTS "Mesa aberta: criar personagens" ON public.characters;
DROP POLICY IF EXISTS "Mesa aberta: editar personagens" ON public.characters;
DROP POLICY IF EXISTS "Mesa aberta: apagar personagens" ON public.characters;
CREATE POLICY "Fichas visíveis na mesa" ON public.characters
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Jogador cria própria ficha" ON public.characters
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = (select auth.uid()) OR public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Dono ou mestre edita ficha" ON public.characters
  FOR UPDATE TO authenticated
  USING (public.can_edit_character(id))
  WITH CHECK (owner_id = (select auth.uid()) OR auth_user_id = (select auth.uid()) OR public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga ficha" ON public.characters
  FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler skills" ON public.character_skills;
DROP POLICY IF EXISTS "Mesa aberta: criar skills" ON public.character_skills;
DROP POLICY IF EXISTS "Mesa aberta: editar skills" ON public.character_skills;
DROP POLICY IF EXISTS "Mesa aberta: apagar skills" ON public.character_skills;
CREATE POLICY "Skills visíveis na mesa" ON public.character_skills FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Dono ou mestre cria skills" ON public.character_skills FOR INSERT TO authenticated WITH CHECK (public.can_edit_character(character_id));
CREATE POLICY "Dono ou mestre edita skills" ON public.character_skills FOR UPDATE TO authenticated USING (public.can_edit_character(character_id)) WITH CHECK (public.can_edit_character(character_id));
CREATE POLICY "Dono ou mestre apaga skills" ON public.character_skills FOR DELETE TO authenticated USING (public.can_edit_character(character_id));

DROP POLICY IF EXISTS "Mesa aberta: ler armas" ON public.weapons;
DROP POLICY IF EXISTS "Mesa aberta: criar armas" ON public.weapons;
DROP POLICY IF EXISTS "Mesa aberta: editar armas" ON public.weapons;
DROP POLICY IF EXISTS "Mesa aberta: apagar armas" ON public.weapons;
CREATE POLICY "Armas visíveis na mesa" ON public.weapons FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Dono ou mestre cria armas" ON public.weapons FOR INSERT TO authenticated WITH CHECK (public.can_edit_character(character_id));
CREATE POLICY "Dono ou mestre edita armas" ON public.weapons FOR UPDATE TO authenticated USING (public.can_edit_character(character_id)) WITH CHECK (public.can_edit_character(character_id));
CREATE POLICY "Dono ou mestre apaga armas" ON public.weapons FOR DELETE TO authenticated USING (public.can_edit_character(character_id));

DROP POLICY IF EXISTS "Mesa aberta: ler mochila" ON public.backpack_items;
DROP POLICY IF EXISTS "Mesa aberta: criar mochila" ON public.backpack_items;
DROP POLICY IF EXISTS "Mesa aberta: editar mochila" ON public.backpack_items;
DROP POLICY IF EXISTS "Mesa aberta: apagar mochila" ON public.backpack_items;
CREATE POLICY "Mochila visível na mesa" ON public.backpack_items FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Dono ou mestre cria itens" ON public.backpack_items FOR INSERT TO authenticated WITH CHECK (public.can_edit_character(character_id));
CREATE POLICY "Dono ou mestre edita itens" ON public.backpack_items FOR UPDATE TO authenticated USING (public.can_edit_character(character_id)) WITH CHECK (public.can_edit_character(character_id));
CREATE POLICY "Dono ou mestre apaga itens" ON public.backpack_items FOR DELETE TO authenticated USING (public.can_edit_character(character_id));

DROP POLICY IF EXISTS "Mesa aberta: ler corpo" ON public.body_parts;
DROP POLICY IF EXISTS "Mesa aberta: criar corpo" ON public.body_parts;
DROP POLICY IF EXISTS "Mesa aberta: editar corpo" ON public.body_parts;
DROP POLICY IF EXISTS "Mesa aberta: apagar corpo" ON public.body_parts;
CREATE POLICY "Corpo visível na mesa" ON public.body_parts FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Dono ou mestre cria corpo" ON public.body_parts FOR INSERT TO authenticated WITH CHECK (public.can_edit_character(character_id));
CREATE POLICY "Dono ou mestre edita corpo" ON public.body_parts FOR UPDATE TO authenticated USING (public.can_edit_character(character_id)) WITH CHECK (public.can_edit_character(character_id));
CREATE POLICY "Dono ou mestre apaga corpo" ON public.body_parts FOR DELETE TO authenticated USING (public.can_edit_character(character_id));

DROP POLICY IF EXISTS "Mesa aberta: ler monstros" ON public.monsters;
DROP POLICY IF EXISTS "Mesa aberta: criar monstros" ON public.monsters;
DROP POLICY IF EXISTS "Mesa aberta: editar monstros" ON public.monsters;
DROP POLICY IF EXISTS "Mesa aberta: apagar monstros" ON public.monsters;
CREATE POLICY "Bestiário visível na mesa" ON public.monsters FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria monstros" ON public.monsters FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita monstros" ON public.monsters FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga monstros" ON public.monsters FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler combatentes" ON public.combatants;
DROP POLICY IF EXISTS "Mesa aberta: criar combatentes" ON public.combatants;
DROP POLICY IF EXISTS "Mesa aberta: editar combatentes" ON public.combatants;
DROP POLICY IF EXISTS "Mesa aberta: apagar combatentes" ON public.combatants;
CREATE POLICY "Combatentes visíveis na mesa" ON public.combatants FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Dono ou mestre cria combatente" ON public.combatants FOR INSERT TO authenticated WITH CHECK (public.can_edit_combatant(character_id));
CREATE POLICY "Dono ou mestre edita combatente" ON public.combatants FOR UPDATE TO authenticated USING (public.can_edit_combatant(character_id)) WITH CHECK (public.can_edit_combatant(character_id));
CREATE POLICY "Dono ou mestre apaga combatente" ON public.combatants FOR DELETE TO authenticated USING (public.can_edit_combatant(character_id));

DROP POLICY IF EXISTS "Mesa aberta: ler combate" ON public.combat_state;
DROP POLICY IF EXISTS "Mesa aberta: criar combate" ON public.combat_state;
DROP POLICY IF EXISTS "Mesa aberta: editar combate" ON public.combat_state;
CREATE POLICY "Combate visível na mesa" ON public.combat_state FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria combate" ON public.combat_state FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita combate" ON public.combat_state FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler mapa" ON public.battle_map;
DROP POLICY IF EXISTS "Mesa aberta: criar mapa" ON public.battle_map;
DROP POLICY IF EXISTS "Mesa aberta: editar mapa" ON public.battle_map;
CREATE POLICY "Mapa visível na mesa" ON public.battle_map FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria mapa" ON public.battle_map FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita mapa" ON public.battle_map FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler itens no mapa" ON public.battle_map_items;
DROP POLICY IF EXISTS "Mesa aberta: criar itens no mapa" ON public.battle_map_items;
DROP POLICY IF EXISTS "Mesa aberta: editar itens no mapa" ON public.battle_map_items;
DROP POLICY IF EXISTS "Mesa aberta: remover itens no mapa" ON public.battle_map_items;
CREATE POLICY "Itens do mapa visíveis" ON public.battle_map_items FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria itens no mapa" ON public.battle_map_items FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita itens no mapa" ON public.battle_map_items FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Coleta ou mestre remove item" ON public.battle_map_items FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master') OR collectible = true);

DROP POLICY IF EXISTS "Mesa aberta: ler eventos de combate" ON public.combat_events;
DROP POLICY IF EXISTS "Mesa aberta: criar eventos de combate" ON public.combat_events;
DROP POLICY IF EXISTS "Mesa aberta: apagar eventos de combate" ON public.combat_events;
CREATE POLICY "Eventos visíveis na mesa" ON public.combat_events FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Jogador registra evento" ON public.combat_events FOR INSERT TO authenticated WITH CHECK (character_id IS NULL OR public.can_edit_character(character_id) OR public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga eventos" ON public.combat_events FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler rolagens" ON public.rolls;
DROP POLICY IF EXISTS "Mesa aberta: criar rolagens" ON public.rolls;
DROP POLICY IF EXISTS "Mesa aberta: apagar rolagens" ON public.rolls;
CREATE POLICY "Rolagens públicas ou do mestre" ON public.rolls FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL AND (hidden = false OR public.has_role((select auth.uid()), 'master')));
CREATE POLICY "Jogador registra rolagem" ON public.rolls FOR INSERT TO authenticated WITH CHECK (character_id IS NULL OR public.can_edit_character(character_id) OR public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga rolagens" ON public.rolls FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler notas" ON public.gm_notes;
DROP POLICY IF EXISTS "Mesa aberta: criar notas" ON public.gm_notes;
DROP POLICY IF EXISTS "Mesa aberta: editar notas" ON public.gm_notes;
CREATE POLICY "Mestre lê notas" ON public.gm_notes FOR SELECT TO authenticated USING (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre cria notas" ON public.gm_notes FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita notas" ON public.gm_notes FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta config" ON public.app_settings;
CREATE POLICY "Configurações visíveis na mesa" ON public.app_settings FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria configurações" ON public.app_settings FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita configurações" ON public.app_settings FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga configurações" ON public.app_settings FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler itens catalogo" ON public.catalog_items;
DROP POLICY IF EXISTS "Mesa aberta: criar itens catalogo" ON public.catalog_items;
DROP POLICY IF EXISTS "Mesa aberta: editar itens catalogo" ON public.catalog_items;
DROP POLICY IF EXISTS "Mesa aberta: deletar itens catalogo" ON public.catalog_items;
CREATE POLICY "Catálogo visível na mesa" ON public.catalog_items FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria itens do catálogo" ON public.catalog_items FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita itens do catálogo" ON public.catalog_items FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga itens do catálogo" ON public.catalog_items FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler layouts" ON public.map_layouts;
DROP POLICY IF EXISTS "Mesa aberta: criar layouts" ON public.map_layouts;
DROP POLICY IF EXISTS "Mesa aberta: editar layouts" ON public.map_layouts;
DROP POLICY IF EXISTS "Mesa aberta: apagar layouts" ON public.map_layouts;
CREATE POLICY "Layouts visíveis na mesa" ON public.map_layouts FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria layouts" ON public.map_layouts FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita layouts" ON public.map_layouts FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga layouts" ON public.map_layouts FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler mapas regionais" ON public.regional_maps;
DROP POLICY IF EXISTS "Mesa aberta: inserir mapas regionais" ON public.regional_maps;
DROP POLICY IF EXISTS "Mesa aberta: atualizar mapas regionais" ON public.regional_maps;
DROP POLICY IF EXISTS "Mesa aberta: excluir mapas regionais" ON public.regional_maps;
CREATE POLICY "Mapas regionais visíveis" ON public.regional_maps FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria mapas regionais" ON public.regional_maps FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita mapas regionais" ON public.regional_maps FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga mapas regionais" ON public.regional_maps FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler pins de mapa regional" ON public.regional_map_pins;
DROP POLICY IF EXISTS "Mesa aberta: inserir pins de mapa regional" ON public.regional_map_pins;
DROP POLICY IF EXISTS "Mesa aberta: atualizar pins de mapa regional" ON public.regional_map_pins;
DROP POLICY IF EXISTS "Mesa aberta: excluir pins de mapa regional" ON public.regional_map_pins;
CREATE POLICY "Pins revelados ou do mestre" ON public.regional_map_pins FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL AND (is_revealed = true OR public.has_role((select auth.uid()), 'master')));
CREATE POLICY "Mestre cria pins" ON public.regional_map_pins FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita pins" ON public.regional_map_pins FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga pins" ON public.regional_map_pins FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler mensagens" ON public.messages;
DROP POLICY IF EXISTS "Mesa aberta: enviar mensagens" ON public.messages;
DROP POLICY IF EXISTS "Mesa aberta: apagar mensagens" ON public.messages;
CREATE POLICY "Mensagens visíveis na mesa" ON public.messages FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Dono envia mensagem" ON public.messages FOR INSERT TO authenticated WITH CHECK (public.can_edit_character(from_character_id) OR public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga mensagens" ON public.messages FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler contatos do celular" ON public.phone_contacts;
DROP POLICY IF EXISTS "Mesa aberta: criar contatos do celular" ON public.phone_contacts;
DROP POLICY IF EXISTS "Mesa aberta: editar contatos do celular" ON public.phone_contacts;
DROP POLICY IF EXISTS "Mesa aberta: apagar contatos do celular" ON public.phone_contacts;
CREATE POLICY "Contatos visíveis na mesa" ON public.phone_contacts FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria contatos" ON public.phone_contacts FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita contatos" ON public.phone_contacts FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga contatos" ON public.phone_contacts FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler galeria do celular" ON public.phone_gallery;
DROP POLICY IF EXISTS "Mesa aberta: enviar fotos do celular" ON public.phone_gallery;
DROP POLICY IF EXISTS "Mesa aberta: apagar fotos do celular" ON public.phone_gallery;
CREATE POLICY "Galeria visível na mesa" ON public.phone_gallery FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Dono envia fotos" ON public.phone_gallery FOR INSERT TO authenticated WITH CHECK (public.can_edit_character(character_id) OR public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga fotos" ON public.phone_gallery FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler sussurros de sanidade" ON public.sanity_whispers;
DROP POLICY IF EXISTS "Mesa aberta: enviar sussurros de sanidade" ON public.sanity_whispers;
CREATE POLICY "Dono lê sussurros" ON public.sanity_whispers FOR SELECT TO authenticated USING (public.can_edit_character(character_id));
CREATE POLICY "Mestre envia sussurros" ON public.sanity_whispers FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));

DROP POLICY IF EXISTS "Mesa aberta: ler modelos de sussurro" ON public.whisper_presets;
DROP POLICY IF EXISTS "Mesa aberta: inserir modelos de sussurro" ON public.whisper_presets;
DROP POLICY IF EXISTS "Mesa aberta: atualizar modelos de sussurro" ON public.whisper_presets;
DROP POLICY IF EXISTS "Mesa aberta: excluir modelos de sussurro" ON public.whisper_presets;
CREATE POLICY "Modelos visíveis na mesa" ON public.whisper_presets FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Mestre cria modelos" ON public.whisper_presets FOR INSERT TO authenticated WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre edita modelos" ON public.whisper_presets FOR UPDATE TO authenticated USING (public.has_role((select auth.uid()), 'master')) WITH CHECK (public.has_role((select auth.uid()), 'master'));
CREATE POLICY "Mestre apaga modelos" ON public.whisper_presets FOR DELETE TO authenticated USING (public.has_role((select auth.uid()), 'master'));

CREATE OR REPLACE FUNCTION public.transfer_money(_from uuid, _to uuid, _amount integer, _note text DEFAULT '')
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  bal integer;
  sender text;
BEGIN
  IF NOT public.can_edit_character(_from) THEN
    RAISE EXCEPTION 'Sem permissão para mover o dinheiro desta ficha';
  END IF;
  IF _amount IS NULL OR _amount <= 0 THEN RAISE EXCEPTION 'Valor inválido'; END IF;
  IF _from = _to THEN RAISE EXCEPTION 'Não dá para enviar para si mesmo'; END IF;
  SELECT money, name INTO bal, sender FROM public.characters WHERE id = _from FOR UPDATE;
  IF bal IS NULL THEN RAISE EXCEPTION 'Personagem não encontrado'; END IF;
  IF bal < _amount THEN RAISE EXCEPTION 'Saldo insuficiente'; END IF;
  PERFORM 1 FROM public.characters WHERE id = _to FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Destinatário não encontrado'; END IF;
  UPDATE public.characters SET money = money - _amount WHERE id = _from;
  UPDATE public.characters SET money = money + _amount WHERE id = _to;
  INSERT INTO public.messages (from_character_id, from_name, to_character_id, body, kind, amount)
  VALUES (_from, sender, _to, coalesce(_note, ''), 'pix', _amount);
  RETURN bal - _amount;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.transfer_money(uuid, uuid, integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.transfer_money(uuid, uuid, integer, text) TO authenticated, service_role;