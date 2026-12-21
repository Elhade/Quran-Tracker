// Génère src/data/quran/rub-starts.ts depuis l'API quran.com v4 (pagination Madani, 604 pages).
// Usage: node scripts/gen-quran-structure.mjs
import { writeFileSync } from 'node:fs';

const API = 'https://api.quran.com/api/v4';
const get = async (path) => {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(API + path);
      if (r.ok) return r.json();
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 500 * (i + 1)));
  }
  throw new Error('API failed: ' + path);
};

const { rub_el_hizbs } = await get('/rub_el_hizbs');
if (rub_el_hizbs.length !== 240) throw new Error('expected 240 rubs, got ' + rub_el_hizbs.length);

// verse -> page, for the first verse of every rub
const { chapters } = await get('/chapters');
const pageOf = new Map();
const firstOfPage = new Map(); // page -> [surah, ayah] du premier verset de la page
for (const c of chapters) {
  for (let p = 1; ; p++) {
    const d = await get(`/verses/by_chapter/${c.id}?per_page=50&page=${p}&fields=page_number`);
    d.verses.forEach((v) => {
      pageOf.set(v.verse_key, v.page_number);
      const [s, a] = v.verse_key.split(':').map(Number);
      const f = firstOfPage.get(v.page_number);
      if (!f || s * 1000 + a < f[0] * 1000 + f[1]) firstOfPage.set(v.page_number, [s, a]);
    });
    if (!d.pagination.next_page) break;
  }
}

// Aucune correction : on suit quran.com tel quel (rub 106 = 15:49, comme dans le lecteur de l'app).
const OVERRIDES = {};

const row = (surah, ayah) => {
  const page = pageOf.get(`${surah}:${ayah}`);
  const f = firstOfPage.get(page);
  return [page, surah, ayah, f[0] === surah && f[1] === ayah ? 1 : 0];
};

const rows = rub_el_hizbs
  .sort((a, b) => a.rub_el_hizb_number - b.rub_el_hizb_number)
  .map((r) => {
    const ov = OVERRIDES[r.rub_el_hizb_number];
    if (ov) return row(ov[0], ov[1]);
    const surah = Math.min(...Object.keys(r.verse_mapping).map(Number));
    const ayah = Number(r.verse_mapping[surah].split('-')[0]);
    return row(surah, ayah);
  });

const out = `// GÉNÉRÉ par scripts/gen-quran-structure.mjs (API quran.com v4) — ne pas éditer à la main.
// Début de chacun des 240 rub' : [page, sourate, verset, top] (top = 1 si le rub' commence en haut de page). Hizb = ceil(rub/4), Juz = ceil(rub/8).
export const RUB_STARTS: ReadonlyArray<readonly [page: number, surah: number, ayah: number, top: 0 | 1]> = [
${rows.map((r) => `  [${r.join(', ')}],`).join('\n')}
];
`;
writeFileSync(new URL('../src/data/quran/rub-starts.ts', import.meta.url), out);

const pages = Array.from({ length: 604 }, (_, i) => {
  const f = firstOfPage.get(i + 1);
  if (!f) throw new Error('no verse on page ' + (i + 1));
  return f;
});
writeFileSync(new URL('../src/data/quran/page-starts.ts', import.meta.url), `// GÉNÉRÉ par scripts/gen-quran-structure.mjs (API quran.com v4) — ne pas éditer à la main.
// Premier verset [sourate, verset] de chacune des 604 pages du mushaf.
export const PAGE_STARTS: ReadonlyArray<readonly [surah: number, ayah: number]> = [
${pages.map(([s, a]) => `  [${s}, ${a}],`).join('\n')}
];
`);

console.log('ok', rows.length, 'rubs', pages.length, 'pages');
