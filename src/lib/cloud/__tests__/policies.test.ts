/**
 * Règles d'accès prof / élève : les vraies migrations dans un Postgres embarqué (PGlite).
 * Seuls les schémas `auth` et `storage` de Supabase sont imités.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { beforeAll, describe, expect, it } from 'vitest';

const DIR = join(process.cwd(), 'supabase/migrations');
const PROF = '00000000-0000-0000-0000-000000000001';
const ELEVE = '00000000-0000-0000-0000-000000000002';
const TIERS = '00000000-0000-0000-0000-000000000003';
const PROF2 = '00000000-0000-0000-0000-000000000004';
let db: PGlite;

const SUPABASE = `
  CREATE ROLE anon; CREATE ROLE authenticated;
  CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto SCHEMA extensions;
  CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid $$;
  CREATE SCHEMA storage;
  CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean);
  CREATE TABLE storage.objects (bucket_id text, name text);
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql AS $$ SELECT (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  -- comme Supabase : un DELETE SQL direct est refusé, seule l'API Storage pose ce réglage
  CREATE FUNCTION storage.protect_delete() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF current_setting('storage.allow_delete_query', true) IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Direct deletion from storage tables is not allowed'; END IF;
    RETURN NULL; END $$;
  CREATE TRIGGER protect_delete BEFORE DELETE ON storage.objects FOR EACH STATEMENT EXECUTE FUNCTION storage.protect_delete();
  GRANT USAGE ON SCHEMA public, auth, storage, extensions TO anon, authenticated;
  GRANT ALL ON ALL TABLES IN SCHEMA storage TO anon, authenticated;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
`;

/** Runs the queries as a signed-in user, or as `anon` (the parent, who has no account). */
const as = <T>(user: string | null, fn: (tx: Transaction) => Promise<T>) => db.transaction(async (tx) => {
  await tx.query(`SELECT set_config('request.jwt.claims', $1, true)`, [JSON.stringify(user ? { sub: user } : {})]);
  await tx.exec(`SET LOCAL ROLE ${user ? 'authenticated' : 'anon'}`);
  return fn(tx);
});
const q = <T = Record<string, unknown>>(user: string | null, sql: string, args: unknown[] = []) => as(user, async (tx) => (await tx.query<T>(sql, args)).rows);

async function invite(teacher: string, minor = false) {
  const [{ c }] = await q<{ c: string }>(teacher, 'SELECT create_invite() AS c');
  const [r] = await q<{ link_id: string; parent_token: string | null }>(ELEVE, 'SELECT * FROM accept_invite($1, $2, $3)', [c, minor, minor ? 'parent@test.local' : null]);
  return r;
}
const sendAudio = (from: string, to: string, link: string, path: string) => as(from, async (tx) => {
  await tx.query(`INSERT INTO storage.objects VALUES ('audios', $1)`, [path]);
  await tx.query(`INSERT INTO audio_messages (link_id, from_id, to_id, page, kind, mime, duration_s, storage_path) VALUES ($1,$2,$3,3,'lecture','audio/webm',2,$4)`, [link, from, to, path]);
});
const annotate = (author: string, role: 'eleve' | 'prof', link: string, id: string) =>
  q(author, `INSERT INTO shared_annotations (id, link_id, owner_id, author_id, author_role, page, data) VALUES ($1,$2,$3,$4,$5,3,'{}') ON CONFLICT (link_id, id) DO UPDATE SET data = EXCLUDED.data, deleted_at = NULL`, [id, link, ELEVE, author, role]);
const visible = async (user: string, table: 'audio_messages' | 'shared_annotations', link: string) =>
  (await q(user, `SELECT 1 FROM ${table} WHERE link_id = $1`, [link])).length;

beforeAll(async () => {
  db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(SUPABASE);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(join(DIR, f), 'utf8'));
  for (const [id, prenom] of [[PROF, 'Karim'], [ELEVE, 'Yanis'], [TIERS, null], [PROF2, null]]) await db.query('INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3)', [id, `${id}@test.local`, JSON.stringify({ prenom })]);
}, 60_000);

describe('relation prof / élève', () => {
  let link: string;
  beforeAll(async () => {
    link = (await invite(PROF)).link_id;
    await q(ELEVE, 'SELECT set_share($1, true)', [link]);
  });

  it('montre le prénom à l’autre, refuse une deuxième relation avec le même prof', async () => {
    expect(await q(PROF, 'SELECT student_name FROM my_students() WHERE link_id = $1', [link])).toEqual([{ student_name: 'Yanis' }]);
    expect(await q(ELEVE, 'SELECT teacher_name, parent_token FROM my_teachers() WHERE link_id = $1', [link])).toEqual([{ teacher_name: 'Karim', parent_token: null }]);
    await expect(invite(PROF)).rejects.toThrow(/déjà lié/);
  });

  it('partage les tracés de l’élève, identifiants non UUID compris, avec deux profs', async () => {
    const other = (await invite(PROF2)).link_id;
    await q(ELEVE, 'SELECT set_share($1, true)', [other]);
    await annotate(ELEVE, 'eleve', link, '1798807657396-dkr8');
    await annotate(ELEVE, 'eleve', other, '1798807657396-dkr8');
    await annotate(ELEVE, 'eleve', link, '1798807657396-dkr8');
    expect(await visible(PROF, 'shared_annotations', link)).toBe(1);
    expect(await visible(PROF2, 'shared_annotations', other)).toBe(1);
    expect(await visible(TIERS, 'shared_annotations', link)).toBe(0);
  });

  it('laisse le prof annoter et envoyer un audio, pas un tiers', async () => {
    await annotate(PROF, 'prof', link, 'p1');
    await sendAudio(PROF, ELEVE, link, `${link}/prof.webm`);
    expect(await visible(ELEVE, 'audio_messages', link)).toBe(1);
    await expect(annotate(TIERS, 'prof', link, 'x')).rejects.toThrow(/row-level security/);
    await expect(sendAudio(TIERS, ELEVE, link, `${link}/x.webm`)).rejects.toThrow(/row-level security/);
    await expect(sendAudio(PROF, TIERS, link, `${link}/y.webm`)).rejects.toThrow(/row-level security/);
  });

  it('supprime un audio et un tracé, seulement pour qui en a le droit', async () => {
    const [{ id }] = await q<{ id: string }>(ELEVE, 'SELECT id FROM audio_messages WHERE link_id = $1', [link]);
    await q(TIERS, 'SELECT delete_audio($1)', [id]);
    await q(TIERS, 'SELECT delete_shared($1, $2)', [link, ['p1']]);
    await q(PROF, 'SELECT delete_shared($1, $2)', [link, ['1798807657396-dkr8']]); // tracé de l'élève : refusé au prof
    expect(await visible(ELEVE, 'audio_messages', link)).toBe(1);
    expect(await visible(ELEVE, 'shared_annotations', link)).toBe(2);
    await q(ELEVE, 'SELECT delete_audio($1)', [id]);
    await q(ELEVE, 'SELECT delete_shared($1, $2)', [link, ['1798807657396-dkr8', 'p1']]); // le sien et celui du prof
    expect(await visible(PROF, 'audio_messages', link)).toBe(0);
    expect(await visible(PROF, 'shared_annotations', link)).toBe(0);
  });
});

describe('direct et ancien prof', () => {
  it('signale l’activité aux deux membres seulement, et garde les annotations d’un ancien prof', async () => {
    const link = (await invite(TIERS)).link_id;
    const seen = async (user: string) => q<{ t: string }>(user, 'SELECT touched_at::text AS t FROM link_activity WHERE link_id = $1', [link]);
    const [before] = await seen(ELEVE);
    await annotate(TIERS, 'prof', link, 'ancien');
    const [after] = await seen(TIERS);
    expect(after.t).not.toBe(before.t);
    expect(await seen(PROF)).toEqual([]);
    await expect(q(ELEVE, 'UPDATE link_activity SET touched_at = now() WHERE link_id = $1 RETURNING 1', [link])).resolves.toEqual([]);
    await q(ELEVE, 'SELECT revoke_link($1)', [link]);
    expect(await seen(TIERS)).toHaveLength(1); // la révocation arrive aussi en direct
    expect(await q(ELEVE, `SELECT 1 FROM shared_annotations WHERE owner_id = $1 AND author_role = 'prof' AND link_id = $2`, [ELEVE, link])).toHaveLength(1);
    expect(await visible(TIERS, 'shared_annotations', link)).toBe(0);
  });
});

describe('élève mineur', () => {
  let link: string;
  let token: string;
  const path = () => `${link}/enfant.webm`;
  const remove = (user: string | null, name: string) => as(user, async (tx) => {
    await tx.exec(`SET LOCAL storage.allow_delete_query = 'true'`); // ce que fait l'API Storage
    await tx.query('DELETE FROM storage.objects WHERE name = $1', [name]);
  });
  const stored = async (name: string) => (await db.query('SELECT 1 FROM storage.objects WHERE name = $1', [name])).rows.length;

  it('attend l’accord du parent', async () => {
    await db.query(`UPDATE teaching_links SET status = 'revoquee' WHERE teacher_id = $1`, [PROF]); // la relation adulte du bloc précédent
    const r = await invite(PROF, true);
    link = r.link_id; token = r.parent_token!;
    expect(token).toHaveLength(36);
    // le lien reste retrouvable par l'élève, et le prénom n'est pas montré au prof avant l'accord
    expect(await q(ELEVE, 'SELECT parent_token FROM my_teachers() WHERE link_id = $1', [link])).toEqual([{ parent_token: token }]);
    expect(await q(PROF, 'SELECT student_name FROM my_students() WHERE link_id = $1', [link])).toEqual([{ student_name: null }]);
    expect(await q(null, 'SELECT parent_status($1) AS s', [token])).toEqual([{ s: 'invitee' }]);
    expect(await q(null, 'SELECT parent_status($1) AS s', ['faux'])).toEqual([{ s: null }]);
    await expect(sendAudio(ELEVE, PROF, link, path())).rejects.toThrow(/row-level security/);
    expect(await q(null, 'SELECT parent_confirm($1) AS ok', [token])).toEqual([{ ok: true }]);
    await sendAudio(ELEVE, PROF, link, path());
  });

  it('ne laisse pas un anonyme effacer les audios avant le retrait', async () => {
    await remove(null, path());
    expect(await stored(path())).toBe(1);
  });

  it('au retrait, révoque puis permet d’effacer les fichiers, même après une révocation par l’élève', async () => {
    await q(ELEVE, 'SELECT revoke_link($1)', [link]);
    expect(await q(null, 'SELECT parent_withdraw($1) AS ok', [token])).toEqual([{ ok: true }]);
    expect(await q(null, 'SELECT parent_audio_paths($1) AS p', [token])).toEqual([{ p: path() }]);
    await remove(null, path());
    expect(await stored(path())).toBe(0);
    expect(await q(null, 'SELECT parent_audio_paths($1) AS p', [token])).toEqual([]);
    expect(await q(null, 'SELECT parent_withdraw($1) AS ok', ['faux'])).toEqual([{ ok: false }]);
  });
});
