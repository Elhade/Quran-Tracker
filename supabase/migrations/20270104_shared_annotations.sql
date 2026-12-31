-- Quran Tracker V4 — module QT4-12 : traces partagées prof / élève (rejouable)
-- Dépend de 20270102_teaching.sql (is_active_member vient de 20270103_audio.sql).

CREATE TABLE IF NOT EXISTS shared_annotations (
  id          UUID PRIMARY KEY,
  link_id     UUID NOT NULL REFERENCES teaching_links(id) ON DELETE CASCADE,
  owner_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,   -- l'élève, propriétaire du carnet
  author_id   UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_role TEXT NOT NULL CHECK (author_role IN ('eleve', 'prof')),
  riwaya      TEXT NOT NULL DEFAULT 'hafs' CHECK (riwaya IN ('hafs', 'warsh')),
  page        INT  NOT NULL CHECK (page BETWEEN 1 AND 604),
  data        JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS shared_annotations_page ON shared_annotations (link_id, riwaya, page);

ALTER TABLE shared_annotations ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.link_shares(p_link UUID) RETURNS BOOLEAN
LANGUAGE sql SECURITY DEFINER SET search_path = public STABLE AS $$
  SELECT COALESCE((SELECT share_strokes FROM teaching_links WHERE id = p_link AND status = 'active'), false);
$$;

-- Lecture : l'élève lit tout son carnet ; le prof lit ses propres annotations, et celles de l'élève SEULEMENT si l'élève partage.
DROP POLICY IF EXISTS "sa_select" ON shared_annotations;
CREATE POLICY "sa_select" ON shared_annotations FOR SELECT TO authenticated USING (
  deleted_at IS NULL AND public.is_active_member(link_id) AND (
    owner_id = auth.uid()
    OR author_id = auth.uid()
    OR (author_role = 'eleve' AND public.link_shares(link_id))
  )
);

-- Écriture : le prof annote le carnet de son élève (role 'prof') ; l'élève copie ses tracés (role 'eleve') seulement s'il partage.
DROP POLICY IF EXISTS "sa_insert" ON shared_annotations;
CREATE POLICY "sa_insert" ON shared_annotations FOR INSERT TO authenticated WITH CHECK (
  author_id = auth.uid() AND public.is_active_member(link_id) AND (
    (author_role = 'prof' AND EXISTS (SELECT 1 FROM teaching_links l WHERE l.id = link_id AND l.teacher_id = auth.uid() AND l.student_id = owner_id))
    OR (author_role = 'eleve' AND owner_id = auth.uid() AND public.link_shares(link_id))
  )
);

-- Modification / suppression : l'auteur seulement ; l'élève peut en plus supprimer les annotations de son prof (c'est son carnet).
DROP POLICY IF EXISTS "sa_update" ON shared_annotations;
CREATE POLICY "sa_update" ON shared_annotations FOR UPDATE TO authenticated
  USING (public.is_active_member(link_id) AND (author_id = auth.uid() OR (owner_id = auth.uid() AND author_role = 'prof')))
  WITH CHECK (author_id = auth.uid() OR owner_id = auth.uid());

CREATE OR REPLACE FUNCTION public.sa_guard() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.author_id <> OLD.author_id OR NEW.owner_id <> OLD.owner_id OR NEW.link_id <> OLD.link_id OR NEW.author_role <> OLD.author_role THEN
    RAISE EXCEPTION 'Auteur, propriétaire et relation ne changent pas';
  END IF;
  -- seul l'auteur change le contenu ; le propriétaire ne peut que supprimer (deleted_at)
  IF NEW.data IS DISTINCT FROM OLD.data AND auth.uid() <> OLD.author_id THEN
    RAISE EXCEPTION 'Seul l''auteur modifie une annotation';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sa_guard_trg ON shared_annotations;
CREATE TRIGGER sa_guard_trg BEFORE UPDATE ON shared_annotations FOR EACH ROW EXECUTE FUNCTION public.sa_guard();

-- Quand l'élève coupe le partage ou révoque : ses copies disparaissent de la vue du prof (la lecture est conditionnée par link_shares).
-- Les annotations du prof restent chez l'élève, étiquetées « ancien prof » : lecture par owner_id quel que soit l'état du lien.
DROP POLICY IF EXISTS "sa_select_former" ON shared_annotations;
CREATE POLICY "sa_select_former" ON shared_annotations FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND owner_id = auth.uid() AND author_role = 'prof');

-- ── Tests de politiques à rejouer sur une base de test ──
--  tiers : SELECT count(*) FROM shared_annotations → 0 ; INSERT refusé
--  prof sans partage de l'élève : ne voit aucune ligne author_role='eleve'
--  prof révoqué : INSERT refusé (is_active_member), SELECT de ses anciennes lignes → 0
--  élève : UPDATE data d'une ligne 'prof' refusé, UPDATE deleted_at accepté
