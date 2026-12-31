// Génère public/data/warsh/ (un fichier par page + un index) à partir du jeu de données « Warsh Page Glyph V4 » de fonts.quran.ws.
// Usage : node scripts/gen-warsh.mjs <quran-glyphs.json> <quran.json>
//   https://fonts.quran.ws/bundles/warsh-glyphs-v4/quran-glyphs.json  (glyphes par verset, police par plage)
//   https://fonts.quran.ws/bundles/warsh-glyphs-v4/quran.json         (texte, page 1-604 et juz par verset, numérotation de Warch)
// Sortie : p<N>.json = { v: [[sourate, verset, plage de police, "glyphes"]] }, index.json = { starts, juz, pages }.
// Un glyphe = un mot ; le dernier glyphe d'un verset est le médaillon de fin. Aucune coupe de ligne n'existe dans la source (flux justifié).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const [gf, qf] = process.argv.slice(2);
if (!gf || !qf) { console.error('usage: node scripts/gen-warsh.mjs <quran-glyphs.json> <quran.json>'); process.exit(1); }
const glyphs = JSON.parse(readFileSync(gf, 'utf8')).ayat;
const text = JSON.parse(readFileSync(qf, 'utf8')).ayat;
const meta = new Map(text.map((v) => [`${v.surah}:${v.ayah}`, v]));

const out = 'public/data/warsh';
mkdirSync(out, { recursive: true });
const pages = {};
const starts = {};
const juzStart = {};
let lastPage = 1, lastJuz = 1;
for (const a of glyphs) {
  const m = meta.get(`${a.surah}:${a.ayah}`);
  // a verse present only in the glyph set (16:128) follows the page of the verse before it
  const page = m?.page ?? lastPage, juz = m?.juz ?? lastJuz;
  lastPage = page; lastJuz = juz;
  const c = a.chunks[0];
  const range = Number(/_(\d+)_W$/.exec(c.family)[1]);
  (pages[page] ??= []).push([a.surah, a.ayah, range, c.text]);
  if (a.ayah === 1) starts[a.surah] ??= page;
  if (juz > 0) juzStart[juz] ??= page;
}
const n = Object.keys(pages).length;
if (n !== 604) console.warn(`attention : ${n} pages (604 attendues)`);
for (const [p, v] of Object.entries(pages)) writeFileSync(`${out}/p${p}.json`, JSON.stringify({ v }));
writeFileSync(`${out}/index.json`, JSON.stringify({ pages: n, starts, juz: juzStart }));
console.log(`${n} pages, ${Object.keys(starts).length} sourates, ${Object.keys(juzStart).length} juz → ${out}`);
