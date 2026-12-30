-- PIN fora do alcance dos jogadores. `characters` é lida por todos na mesa: ali fica só a marca
-- 'sim' (tem PIN). O código do PIN vai para um cofre que só o servidor abre.
CREATE TABLE IF NOT EXISTS public.character_pins (
  character_id uuid PRIMARY KEY REFERENCES public.characters(id) ON DELETE CASCADE
    DEFERRABLE INITIALLY DEFERRED,
  pin_hash text NOT NULL,
  pin_salt text NOT NULL
);
CREATE TABLE IF NOT EXISTS public.pin_attempts (
  key text PRIMARY KEY,
  fails integer NOT NULL DEFAULT 0,
  since timestamptz NOT NULL DEFAULT now()
);
-- Sem nenhuma política: nem o mestre lê pelo navegador.
ALTER TABLE public.character_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pin_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.character_pins, public.pin_attempts FROM public, anon, authenticated;
GRANT ALL ON public.character_pins, public.pin_attempts TO service_role;

-- Todo PIN gravado na ficha (servidor, backup antigo) cai no cofre, e a ficha fica só com a marca.
CREATE OR REPLACE FUNCTION public.store_character_pin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.pin_hash NOT IN ('', 'sim') AND NEW.pin_salt <> '' THEN
    INSERT INTO character_pins (character_id, pin_hash, pin_salt)
    VALUES (NEW.id, NEW.pin_hash, NEW.pin_salt)
    ON CONFLICT (character_id) DO UPDATE SET pin_hash = EXCLUDED.pin_hash, pin_salt = EXCLUDED.pin_salt;
    NEW.pin_hash := 'sim';
  ELSIF NEW.pin_hash <> '' AND NOT EXISTS (SELECT 1 FROM character_pins WHERE character_id = NEW.id) THEN
    -- Marca sem PIN no cofre (ficha apagada e refeita por backup): volta a oferecer Criar PIN.
    NEW.pin_hash := '';
  ELSIF NEW.pin_hash <> '' THEN
    NEW.pin_hash := 'sim';
  ELSIF TG_OP = 'UPDATE' AND OLD.pin_hash <> '' THEN
    -- Backup de antes de a ficha ter PIN não apaga o PIN de agora. Só o servidor apaga.
    IF auth.uid() IS NULL THEN
      DELETE FROM character_pins WHERE character_id = NEW.id;
    ELSE
      NEW.pin_hash := OLD.pin_hash;
    END IF;
  END IF;
  NEW.pin_salt := '';
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.store_character_pin() FROM public, anon, authenticated;
-- Nome com "store": roda depois de characters_protect_*, que barra quem não pode mexer no PIN.
DROP TRIGGER IF EXISTS characters_store_pin ON public.characters;
CREATE TRIGGER characters_store_pin BEFORE INSERT OR UPDATE OF pin_hash, pin_salt ON public.characters
  FOR EACH ROW EXECUTE FUNCTION public.store_character_pin();

-- Guarda no cofre os PINs que já existem.
UPDATE public.characters SET pin_hash = pin_hash WHERE pin_hash NOT IN ('', 'sim');

-- Reserva uma tentativa antes de conferir o PIN: até _max a cada _minutes. false = esperar.
CREATE OR REPLACE FUNCTION public.take_pin_attempt(_key text, _max integer, _minutes integer) RETURNS boolean
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  used integer;
  oldest timestamptz := now() - make_interval(mins => _minutes);
BEGIN
  DELETE FROM pin_attempts WHERE since < now() - interval '1 day';
  INSERT INTO pin_attempts AS p (key, fails) VALUES (_key, 1)
  ON CONFLICT (key) DO UPDATE SET
    fails = CASE WHEN p.since < oldest THEN 1 ELSE p.fails + 1 END,
    since = CASE WHEN p.since < oldest THEN now() ELSE p.since END
  RETURNING fails INTO used;
  RETURN used <= _max;
END $$;
REVOKE EXECUTE ON FUNCTION public.take_pin_attempt(text, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_pin_attempt(text, integer, integer) TO service_role;

NOTIFY pgrst, 'reload schema';
