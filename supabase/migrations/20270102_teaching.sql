-- Quran Tracker V4 — module QT4-11 : relation prof / élève (rejouable)
-- États : invitee → active → revoquee. Le prof ne lit jamais la table : il passe par des fonctions qui n'exposent
-- ni l'e-mail ni l'âge de l'élève (spec § 7.1 bis).

CREATE TABLE IF NOT EXISTS teaching_links (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id        UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  code              TEXT UNIQUE,
  code_expires_at   TIMESTAMPTZ,
  status            TEXT NOT NULL DEFAULT 'invitee' CHECK (status IN ('invitee', 'active', 'revoquee')),
  share_strokes     BOOLEAN NOT NULL DEFAULT false,
  student_minor     BOOLEAN NOT NULL DEFAULT false,
  parent_email      TEXT,
  parent_token      TEXT UNIQUE,
  parent_confirmed_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at       TIMESTAMPTZ,
  revoked_at        TIMESTAMPTZ,
  revoked_by        UUID
);

-- une seule relation vivante par couple prof / élève
CREATE UNIQUE INDEX IF NOT EXISTS teaching_links_pair ON teaching_links (teacher_id, student_id) WHERE status <> 'revoquee';

ALTER TABLE teaching_links ENABLE ROW LEVEL SECURITY;

-- L'élève lit ses propres liens (avec ses réglages) ; le prof n'a AUCUNE lecture directe.
DROP POLICY IF EXISTS "student_reads_own_links" ON teaching_links;
CREATE POLICY "student_reads_own_links" ON teaching_links FOR SELECT TO authenticated USING (student_id = auth.uid());
-- Aucune politique INSERT / UPDATE / DELETE : tout passe par les fonctions ci-dessous.

-- Code d'invitation : 8 caractères sans ambiguïté (ni 0, O, 1, I), valable 7 jours, usage unique.
CREATE OR REPLACE FUNCTION public.create_invite() RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  alphabet CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c TEXT;
  tries INT := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  LOOP
    c := '';
    FOR i IN 1..8 LOOP c := c || substr(alphabet, 1 + floor(random() * 32)::int, 1); END LOOP;
    BEGIN
      INSERT INTO teaching_links (teacher_id, code, code_expires_at) VALUES (auth.uid(), c, now() + interval '7 days');
      RETURN c;
    EXCEPTION WHEN unique_violation THEN
      tries := tries + 1;
      IF tries > 5 THEN RAISE; END IF;
    END;
  END LOOP;
END;
$$;

-- L'élève saisit le code. Mineur : le lien reste « invitee » jusqu'à la confirmation du parent (jeton à transmettre au parent).
CREATE OR REPLACE FUNCTION public.accept_invite(p_code TEXT, p_minor BOOLEAN, p_parent_email TEXT DEFAULT NULL)
RETURNS TABLE (link_id UUID, needs_parent BOOLEAN, parent_token TEXT)
-- « extensions » : c'est là que Supabase installe pgcrypto (gen_random_bytes)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE l teaching_links; tok TEXT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise'; END IF;
  SELECT * INTO l FROM teaching_links WHERE code = upper(trim(p_code)) AND student_id IS NULL AND status = 'invitee' AND code_expires_at > now() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Code invalide ou expiré'; END IF;
  IF l.teacher_id = auth.uid() THEN RAISE EXCEPTION 'Tu ne peux pas être ton propre élève'; END IF;
  IF EXISTS (SELECT 1 FROM teaching_links WHERE teacher_id = l.teacher_id AND student_id = auth.uid() AND status <> 'revoquee') THEN
    RAISE EXCEPTION 'Tu es déjà lié à ce prof';
  END IF;
  IF p_minor THEN
    IF p_parent_email IS NULL OR p_parent_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'Adresse du parent requise'; END IF;
    tok := encode(gen_random_bytes(18), 'hex');
    UPDATE teaching_links SET student_id = auth.uid(), student_minor = true, parent_email = p_parent_email, parent_token = tok,
      code = NULL, accepted_at = now() WHERE id = l.id;
    RETURN QUERY SELECT l.id, true, tok;
  ELSE
    UPDATE teaching_links SET student_id = auth.uid(), status = 'active', code = NULL, accepted_at = now() WHERE id = l.id;
    RETURN QUERY SELECT l.id, false, NULL::TEXT;
  END IF;
END;
$$;

-- Le parent confirme (ou retire) son accord par le lien : appelable sans compte, protégé par le jeton secret.
CREATE OR REPLACE FUNCTION public.parent_confirm(p_token TEXT) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE teaching_links SET status = 'active', parent_confirmed_at = now() WHERE parent_token = p_token AND status = 'invitee' AND student_id IS NOT NULL;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.parent_withdraw(p_token TEXT) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE teaching_links SET status = 'revoquee', revoked_at = now(), share_strokes = false WHERE parent_token = p_token AND status <> 'revoquee';
  RETURN FOUND;
END;
$$;
GRANT EXECUTE ON FUNCTION public.parent_confirm(TEXT), public.parent_withdraw(TEXT) TO anon, authenticated;

-- Révocation par l'une ou l'autre partie, immédiate.
CREATE OR REPLACE FUNCTION public.revoke_link(p_id UUID) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE teaching_links SET status = 'revoquee', revoked_at = now(), revoked_by = auth.uid(), share_strokes = false, code = NULL
  WHERE id = p_id AND (teacher_id = auth.uid() OR student_id = auth.uid());
END;
$$;

-- « Partager mes tracés » : réservé à l'élève, refusé tant que le parent n'a pas confirmé (mineur).
CREATE OR REPLACE FUNCTION public.set_share(p_id UUID, p_share BOOLEAN) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE teaching_links SET share_strokes = p_share WHERE id = p_id AND student_id = auth.uid() AND status = 'active';
END;
$$;

-- Vue du prof : ses élèves SANS e-mail ni âge. Seul le prénom du profil est montré, et seulement pour une relation active.
-- DROP : le type de retour a changé, CREATE OR REPLACE ne suffit pas.
DROP FUNCTION IF EXISTS public.my_students();
CREATE FUNCTION public.my_students()
RETURNS TABLE (link_id UUID, student_id UUID, status TEXT, share_strokes BOOLEAN, code TEXT, code_expires_at TIMESTAMPTZ, accepted_at TIMESTAMPTZ, student_name TEXT)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT l.id, l.student_id, l.status, l.share_strokes, l.code, l.code_expires_at, l.accepted_at, CASE WHEN l.status = 'active' THEN p.prenom END
  FROM teaching_links l LEFT JOIN profiles p ON p.id = l.student_id
  WHERE l.teacher_id = auth.uid() AND l.status <> 'revoquee' ORDER BY l.created_at DESC;
$$;

-- Vue de l'élève : ses profs (prénom, aucun e-mail) et, tant que le parent n'a pas répondu, le lien à lui transmettre.
DROP FUNCTION IF EXISTS public.my_teachers();
CREATE FUNCTION public.my_teachers()
RETURNS TABLE (link_id UUID, teacher_id UUID, status TEXT, share_strokes BOOLEAN, student_minor BOOLEAN, parent_confirmed BOOLEAN, accepted_at TIMESTAMPTZ, teacher_name TEXT, parent_token TEXT)
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT l.id, l.teacher_id, l.status, l.share_strokes, l.student_minor, l.parent_confirmed_at IS NOT NULL, l.accepted_at, p.prenom,
    CASE WHEN l.status = 'invitee' THEN l.parent_token END
  FROM teaching_links l LEFT JOIN profiles p ON p.id = l.teacher_id
  WHERE l.student_id = auth.uid() AND l.status <> 'revoquee' ORDER BY l.accepted_at DESC;
$$;

-- Page du parent : l'état de la demande (NULL = lien inconnu), pour ne proposer que les boutons utiles.
CREATE OR REPLACE FUNCTION public.parent_status(p_token TEXT) RETURNS TEXT
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT status FROM teaching_links WHERE parent_token = p_token;
$$;
GRANT EXECUTE ON FUNCTION public.parent_status(TEXT) TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_invite(), public.accept_invite(TEXT, BOOLEAN, TEXT), public.revoke_link(UUID), public.set_share(UUID, BOOLEAN), public.my_students(), public.my_teachers() TO authenticated;
