-- ─────────────────────────────────────────────────────────────────────────────
-- Quran Tracker — schéma complet (remplace toutes les migrations précédentes)
--
-- À exécuter UNE fois dans Supabase → SQL Editor. Rejouable sans erreur.
--   • supprime les anciennes tables inutilisées (tracker_settings, tracked_sections,
--     revision_logs, daily_progress, user_notes) ⚠ leurs données sont perdues
--   • profiles   : profil de l'utilisateur (créé automatiquement à l'inscription)
--   • user_state : sauvegarde cloud de l'app (sourates, cycles, plan…), 1 ligne / utilisateur
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

-- ── 1. Nettoyage de l'ancien schéma ──────────────────────────────────────────
DROP TABLE IF EXISTS user_notes        CASCADE;
DROP TABLE IF EXISTS daily_progress    CASCADE;
DROP TABLE IF EXISTS revision_logs     CASCADE;
DROP TABLE IF EXISTS tracked_sections  CASCADE;
DROP TABLE IF EXISTS tracker_settings  CASCADE;


-- ── 2. Fonction commune : updated_at posé par le serveur ─────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;


-- ── 3. profiles ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email           TEXT,
  nom             TEXT,
  prenom          TEXT,
  display_name    TEXT        NOT NULL DEFAULT 'Utilisateur',
  avatar_initials TEXT        NOT NULL DEFAULT 'U',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- si une ancienne version de la table existait avec moins de colonnes
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS email           TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS nom             TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS prenom          TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS display_name    TEXT        NOT NULL DEFAULT 'Utilisateur';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS avatar_initials TEXT        NOT NULL DEFAULT 'U';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS created_at      TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS updated_at      TIMESTAMPTZ NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS profiles_set_updated_at ON profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- l'insertion est faite par le trigger d'inscription ; l'utilisateur lit et modifie sa ligne
DROP POLICY IF EXISTS "own_profiles"        ON profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Crée la ligne profile à l'inscription (reprend prénom / nom du formulaire)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_prenom TEXT := NULLIF(NEW.raw_user_meta_data->>'prenom', '');
  v_nom    TEXT := NULLIF(NEW.raw_user_meta_data->>'nom', '');
BEGIN
  INSERT INTO public.profiles (id, email, prenom, nom, display_name, avatar_initials)
  VALUES (
    NEW.id, NEW.email, v_prenom, v_nom,
    COALESCE(v_prenom, 'Utilisateur'),
    upper(left(COALESCE(v_prenom, NEW.email, 'U'), 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- comptes déjà existants sans profil
INSERT INTO public.profiles (id, email)
SELECT id, email FROM auth.users
ON CONFLICT (id) DO NOTHING;


-- ── 4. user_state : sauvegarde cloud de l'app ────────────────────────────────
CREATE TABLE IF NOT EXISTS user_state (
  user_id    UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  data       JSONB       NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS user_state_set_updated_at ON user_state;
CREATE TRIGGER user_state_set_updated_at
  BEFORE INSERT OR UPDATE ON user_state
  FOR EACH ROW EXECUTE PROCEDURE public.set_updated_at();

ALTER TABLE user_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "own_user_state" ON user_state;
CREATE POLICY "own_user_state" ON user_state
  FOR ALL
  USING      (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

COMMIT;
