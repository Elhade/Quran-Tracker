-- Quran Tracker V4 : mise à jour en direct prof / élève (rejouable)
-- Dépend de 20270102 à 20270104. Une ligne par relation, sans aucun contenu : « quelque chose a changé ».
-- L'application s'y abonne (Realtime) puis relit les données, avec leurs propres règles d'accès. Une suppression
-- douce ne serait pas diffusée directement : la ligne supprimée ne passe plus la règle de lecture.

CREATE TABLE IF NOT EXISTS link_activity (
  link_id    UUID PRIMARY KEY REFERENCES teaching_links(id) ON DELETE CASCADE,
  touched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE link_activity ENABLE ROW LEVEL SECURITY;

-- Quel que soit l'état de la relation, pour qu'une révocation arrive aussi en direct.
CREATE OR REPLACE FUNCTION public.is_link_member(p_link UUID) RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM teaching_links WHERE id = p_link AND auth.uid() IN (teacher_id, student_id));
$$;

DROP POLICY IF EXISTS "activity_select" ON link_activity;
CREATE POLICY "activity_select" ON link_activity FOR SELECT TO authenticated USING (public.is_link_member(link_id));
-- Aucune politique d'écriture : seuls les déclencheurs ci-dessous écrivent.

CREATE OR REPLACE FUNCTION public.touch_link() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l UUID;
BEGIN
  IF TG_TABLE_NAME = 'teaching_links' THEN l := NEW.id; ELSE l := NEW.link_id; END IF;
  INSERT INTO link_activity (link_id, touched_at) VALUES (l, clock_timestamp())
    ON CONFLICT (link_id) DO UPDATE SET touched_at = EXCLUDED.touched_at;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS touch_link_trg ON teaching_links;
CREATE TRIGGER touch_link_trg AFTER INSERT OR UPDATE ON teaching_links FOR EACH ROW EXECUTE FUNCTION public.touch_link();
DROP TRIGGER IF EXISTS touch_link_trg ON shared_annotations;
CREATE TRIGGER touch_link_trg AFTER INSERT OR UPDATE ON shared_annotations FOR EACH ROW EXECUTE FUNCTION public.touch_link();
DROP TRIGGER IF EXISTS touch_link_trg ON audio_messages;
CREATE TRIGGER touch_link_trg AFTER INSERT OR UPDATE ON audio_messages FOR EACH ROW EXECUTE FUNCTION public.touch_link();

-- Publication Realtime (absente hors Supabase).
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'link_activity') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.link_activity;
  END IF;
END $$;
