-- Quran Tracker V4 — module QT4-10 : formulaire « Nous écrire » (rejouable)

CREATE TABLE IF NOT EXISTS contact_messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  subject    TEXT NOT NULL,
  message    TEXT NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  reply_to   TEXT NOT NULL CHECK (reply_to ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  tech       TEXT,
  ip         TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;

-- Insertion ouverte (visiteurs et comptes), aucune lecture ni modification côté client :
-- le propriétaire du projet lit la table depuis le tableau de bord Supabase (rôle service).
DROP POLICY IF EXISTS "contact_insert" ON contact_messages;
CREATE POLICY "contact_insert" ON contact_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

-- Anti-spam : adresse IP relevée côté serveur, 5 messages par heure et par IP au plus.
CREATE OR REPLACE FUNCTION public.contact_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  hdr TEXT := current_setting('request.headers', true);
  addr TEXT;
BEGIN
  addr := split_part(coalesce((hdr::jsonb)->>'x-forwarded-for', 'inconnue'), ',', 1);
  NEW.ip := addr;
  IF (SELECT count(*) FROM contact_messages WHERE ip = addr AND created_at > now() - interval '1 hour') >= 5 THEN
    RAISE EXCEPTION 'Trop de messages, réessaie plus tard' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contact_limit_trg ON contact_messages;
CREATE TRIGGER contact_limit_trg BEFORE INSERT ON contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.contact_limit();
