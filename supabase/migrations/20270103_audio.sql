-- Quran Tracker V4 — module QT4-13 : audios prof / élève (rejouable)
-- Dépend de 20270102_teaching.sql. Bucket privé « audios », 60 s au plus, URLs signées de 10 min côté client.

CREATE TABLE IF NOT EXISTS audio_messages (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  link_id      UUID NOT NULL REFERENCES teaching_links(id) ON DELETE CASCADE,
  from_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  to_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  riwaya       TEXT NOT NULL DEFAULT 'hafs' CHECK (riwaya IN ('hafs', 'warsh')),
  page         INT  NOT NULL CHECK (page BETWEEN 1 AND 604),
  word         TEXT,
  kind         TEXT NOT NULL CHECK (kind IN ('lecture', 'correctif')),
  mime         TEXT NOT NULL,
  duration_s   INT  NOT NULL CHECK (duration_s BETWEEN 1 AND 60),
  storage_path TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  heard_at     TIMESTAMPTZ,
  deleted_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS audio_messages_page ON audio_messages (link_id, riwaya, page);

ALTER TABLE audio_messages ENABLE ROW LEVEL SECURITY;

-- Membre d'une relation ACTIVE (un mineur sans accord du parent n'est jamais « active »).
CREATE OR REPLACE FUNCTION public.is_active_member(p_link UUID) RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM teaching_links WHERE id = p_link AND status = 'active' AND auth.uid() IN (teacher_id, student_id));
$$;

DROP POLICY IF EXISTS "audio_select" ON audio_messages;
CREATE POLICY "audio_select" ON audio_messages FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND auth.uid() IN (from_id, to_id) AND public.is_active_member(link_id));

-- L'autre membre de la relation. SECURITY DEFINER : le prof n'a pas le droit de lire teaching_links.
CREATE OR REPLACE FUNCTION public.link_peer(p_link UUID) RETURNS UUID
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT CASE WHEN teacher_id = auth.uid() THEN student_id ELSE teacher_id END FROM teaching_links WHERE id = p_link AND auth.uid() IN (teacher_id, student_id);
$$;

DROP POLICY IF EXISTS "audio_insert" ON audio_messages;
CREATE POLICY "audio_insert" ON audio_messages FOR INSERT TO authenticated
  WITH CHECK (from_id = auth.uid() AND public.is_active_member(link_id)
    AND to_id = public.link_peer(link_id));

-- Mise à jour : le destinataire marque « écouté », l'un ou l'autre peut supprimer (deleted_at) ; rien d'autre ne change.
DROP POLICY IF EXISTS "audio_update" ON audio_messages;
CREATE POLICY "audio_update" ON audio_messages FOR UPDATE TO authenticated
  USING (auth.uid() IN (from_id, to_id) AND public.is_active_member(link_id)) WITH CHECK (auth.uid() IN (from_id, to_id));

CREATE OR REPLACE FUNCTION public.audio_guard() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.link_id, NEW.from_id, NEW.to_id, NEW.riwaya, NEW.page, NEW.word, NEW.kind, NEW.mime, NEW.duration_s, NEW.storage_path, NEW.created_at)
     IS DISTINCT FROM (OLD.link_id, OLD.from_id, OLD.to_id, OLD.riwaya, OLD.page, OLD.word, OLD.kind, OLD.mime, OLD.duration_s, OLD.storage_path, OLD.created_at) THEN
    RAISE EXCEPTION 'Seuls « écouté » et la suppression sont modifiables';
  END IF;
  IF NEW.heard_at IS DISTINCT FROM OLD.heard_at AND auth.uid() <> OLD.to_id THEN
    RAISE EXCEPTION 'Seul le destinataire marque un audio comme écouté';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS audio_guard_trg ON audio_messages;
CREATE TRIGGER audio_guard_trg BEFORE UPDATE ON audio_messages FOR EACH ROW EXECUTE FUNCTION public.audio_guard();

-- Suppression douce par fonction : un UPDATE direct est refusé, car la ligne supprimée ne passe plus la règle de lecture.
CREATE OR REPLACE FUNCTION public.delete_audio(p_id UUID) RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE audio_messages SET deleted_at = now()
  WHERE id = p_id AND deleted_at IS NULL AND auth.uid() IN (from_id, to_id) AND public.is_active_member(link_id);
$$;
GRANT EXECUTE ON FUNCTION public.delete_audio(UUID) TO authenticated;

-- Bucket privé ; chemin « <link_id>/<fichier> » ; lecture et dépôt réservés aux membres d'une relation active.
INSERT INTO storage.buckets (id, name, public) VALUES ('audios', 'audios', false) ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "audios_read" ON storage.objects;
CREATE POLICY "audios_read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'audios' AND public.is_active_member(((storage.foldername(name))[1])::uuid));
DROP POLICY IF EXISTS "audios_write" ON storage.objects;
CREATE POLICY "audios_write" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'audios' AND public.is_active_member(((storage.foldername(name))[1])::uuid));

-- Retrait de l'accord du parent : le lien est révoqué ET les audios de l'élève sont supprimés (spec § 7.1 bis).
-- Supabase interdit le DELETE SQL sur storage.objects : les fichiers sont effacés par l'API Storage (page /parent),
-- avec la liste donnée par parent_audio_paths. Rejouable : le parent peut recliquer si l'effacement a échoué.
CREATE OR REPLACE FUNCTION public.parent_withdraw(p_token TEXT) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l teaching_links;
BEGIN
  SELECT * INTO l FROM teaching_links WHERE parent_token = p_token;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE teaching_links SET status = 'revoquee', revoked_at = COALESCE(revoked_at, now()), share_strokes = false WHERE id = l.id;
  UPDATE audio_messages SET deleted_at = now() WHERE link_id = l.id AND from_id = l.student_id AND deleted_at IS NULL;
  RETURN true;
END;
$$;

-- Un fichier d'élève mineur, supprimé, dont la relation est révoquée : plus personne n'a à le garder.
CREATE OR REPLACE FUNCTION public.is_purgeable_audio(p_name TEXT) RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM audio_messages m JOIN teaching_links l ON l.id = m.link_id
    WHERE m.storage_path = p_name AND m.from_id = l.student_id AND m.deleted_at IS NOT NULL AND l.status = 'revoquee' AND l.student_minor);
$$;

-- Fichiers encore présents à effacer après le retrait, protégés par le jeton secret du parent.
CREATE OR REPLACE FUNCTION public.parent_audio_paths(p_token TEXT) RETURNS SETOF TEXT
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT m.storage_path FROM audio_messages m JOIN teaching_links l ON l.id = m.link_id
  WHERE l.parent_token = p_token AND public.is_purgeable_audio(m.storage_path)
    AND EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'audios' AND o.name = m.storage_path);
$$;
GRANT EXECUTE ON FUNCTION public.parent_audio_paths(TEXT), public.is_purgeable_audio(TEXT) TO anon, authenticated;

-- Le parent n'a pas de compte : « anon » peut effacer ces seuls fichiers (l'API Storage exige lecture + suppression).
DROP POLICY IF EXISTS "audios_purge_read" ON storage.objects;
CREATE POLICY "audios_purge_read" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'audios' AND public.is_purgeable_audio(name));
DROP POLICY IF EXISTS "audios_purge_delete" ON storage.objects;
CREATE POLICY "audios_purge_delete" ON storage.objects FOR DELETE TO anon, authenticated
  USING (bucket_id = 'audios' AND public.is_purgeable_audio(name));

-- ── Tests de politiques à rejouer sur une base de test (tiers, prof révoqué : aucun accès) ──
-- SET LOCAL ROLE authenticated; SET LOCAL "request.jwt.claims" = '{"sub":"<tiers>"}';
--   SELECT count(*) FROM audio_messages;                      -- attendu : 0
--   INSERT INTO audio_messages (...) VALUES (...);              -- attendu : refusé (RLS)
-- Après revoke_link(<link>) : SELECT count(*) FROM audio_messages côté prof -- attendu : 0
