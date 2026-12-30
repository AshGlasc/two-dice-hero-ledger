-- Mesa com PIN: a 0041 deixou quase toda escrita só para o mestre, e as jogadas dos jogadores pararam.
-- Aqui quem entrou com PIN volta a poder jogar. O que é só do mestre continua só do mestre.
DROP POLICY IF EXISTS "Jogada muda combatente" ON public.combatants;
CREATE POLICY "Jogada muda combatente" ON public.combatants FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Jogada cria combatente" ON public.combatants;
CREATE POLICY "Jogada cria combatente" ON public.combatants FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Dono dispensa companheiro" ON public.combatants;
CREATE POLICY "Dono dispensa companheiro" ON public.combatants FOR DELETE TO authenticated
  USING (controller_id IS NOT NULL AND public.can_edit_character(controller_id));
DROP POLICY IF EXISTS "Jogada passa a vez" ON public.combat_state;
CREATE POLICY "Jogada passa a vez" ON public.combat_state FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Jogada muda mapa" ON public.battle_map;
CREATE POLICY "Jogada muda mapa" ON public.battle_map FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Jogada muda itens do mapa" ON public.battle_map_items;
CREATE POLICY "Jogada muda itens do mapa" ON public.battle_map_items FOR ALL TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Jogada cria infectado" ON public.monsters;
CREATE POLICY "Jogada cria infectado" ON public.monsters FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);

-- Socorro, infecção, entrega de item e dano em aliado mexem na ficha de outro personagem.
DROP POLICY IF EXISTS "Jogada muda ficha" ON public.characters;
CREATE POLICY "Jogada muda ficha" ON public.characters FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Jogada muda corpo" ON public.body_parts;
CREATE POLICY "Jogada muda corpo" ON public.body_parts FOR ALL TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Jogada entrega item" ON public.backpack_items;
CREATE POLICY "Jogada entrega item" ON public.backpack_items FOR ALL TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Jogada entrega arma" ON public.weapons;
CREATE POLICY "Jogada entrega arma" ON public.weapons FOR ALL TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Jogada gera sussurro" ON public.sanity_whispers;
CREATE POLICY "Jogada gera sussurro" ON public.sanity_whispers FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);

-- Esquiva, socorro e morte registram também o personagem do outro.
DROP POLICY IF EXISTS "Jogada registra evento" ON public.combat_events;
CREATE POLICY "Jogada registra evento" ON public.combat_events FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS "Jogada registra rolagem" ON public.rolls;
CREATE POLICY "Jogada registra rolagem" ON public.rolls FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);

-- Ficha criada direto no banco não pode nascer ligada à conta de outra pessoa.
CREATE OR REPLACE FUNCTION public.protect_character_insert() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (select auth.uid()) IS NOT NULL AND NOT public.has_role((select auth.uid()), 'master')
    AND (coalesce(NEW.auth_user_id, auth.uid()) <> auth.uid() OR NEW.pin_hash <> '' OR NEW.pin_salt <> '') THEN
    RAISE EXCEPTION 'Acesso de ficha só pode ser criado pelo servidor ou pelo mestre';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS characters_protect_insert ON public.characters;
CREATE TRIGGER characters_protect_insert BEFORE INSERT ON public.characters
  FOR EACH ROW EXECUTE FUNCTION public.protect_character_insert();

-- O código da ficha liga a conta ao dono: trocar o código deixaria tomar a conta de outro jogador.
CREATE OR REPLACE FUNCTION public.protect_character_id() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'O código da ficha não muda';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS characters_protect_id ON public.characters;
CREATE TRIGGER characters_protect_id BEFORE UPDATE ON public.characters
  FOR EACH ROW EXECUTE FUNCTION public.protect_character_id();

-- Configurações: a jogada só mexe no Olho da ADB. O resto continua do mestre.
CREATE OR REPLACE FUNCTION public.protect_settings() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF (select auth.uid()) IS NOT NULL AND NOT public.has_role((select auth.uid()), 'master')
    AND (to_jsonb(NEW) - 'eye_level' - 'updated_at') IS DISTINCT FROM (to_jsonb(OLD) - 'eye_level' - 'updated_at') THEN
    RAISE EXCEPTION 'Configurações da mesa são do mestre';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS app_settings_protect ON public.app_settings;
CREATE TRIGGER app_settings_protect BEFORE UPDATE ON public.app_settings
  FOR EACH ROW EXECUTE FUNCTION public.protect_settings();
DROP POLICY IF EXISTS "Jogada move o Olho" ON public.app_settings;
CREATE POLICY "Jogada move o Olho" ON public.app_settings FOR UPDATE TO authenticated
  USING ((select auth.uid()) IS NOT NULL) WITH CHECK ((select auth.uid()) IS NOT NULL);

NOTIFY pgrst, 'reload schema';
