// Génère src/data/quran/layout.ts : mise en page 1405 H des 604 pages (15 rangées), avec les signes d'arrêt 1405 H à part.
// Usage : node scripts/gen-layout.mjs <mushaf-1405.json> [--cache dossier]
// Entrée : jeu de données « Mushaf Madina Tajwid V4 1405H » : { pages: [ [rangée…] ×604 ] }, une rangée = un nombre
// (cartouche de cette sourate), 0 (basmala) ou une ligne [[police de page, glyphes, signe d'arrêt 1405 H ?], …].
// L'API quran.com (code_v2) fournit les glyphes 1441 H de chaque mot : on ne garde que ce qui en diffère.
// Réseau requis (604 requêtes), mises en cache dans le dossier --cache si donné.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

const [src] = process.argv.slice(2);
if (!src) { console.error('usage: node scripts/gen-layout.mjs <mushaf-1405.json> [--cache dossier]'); process.exit(1); }
const cacheDir = process.argv.includes('--cache') ? process.argv[process.argv.indexOf('--cache') + 1] : null;
if (cacheDir && !existsSync(cacheDir)) mkdirSync(cacheDir, { recursive: true });
const data = JSON.parse(readFileSync(src, 'utf8'));
if (data.pages.length !== 604) throw new Error('expected 604 pages');

const apiWords = async (page) => {
  const file = cacheDir && `${cacheDir}/p${page}.json`;
  if (file && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  for (let i = 0; i < 5; i++) {
    try {
      const r = await fetch(`https://api.quran.com/api/v4/verses/by_page/${page}?words=true&word_fields=code_v2&per_page=300`);
      if (r.ok) {
        const j = await r.json();
        const words = j.verses.flatMap((v) => v.words.map((w) => w.code_v2));
        if (file) writeFileSync(file, JSON.stringify(words));
        return words;
      }
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 400 * (i + 1)));
  }
  throw new Error('API failed for page ' + page);
};

const layout = {};
const queue = Array.from({ length: 604 }, (_, i) => i + 1);
let problems = 0;
async function worker() {
  for (let page; (page = queue.shift()); ) {
    const api = await apiWords(page);
    const rows = [];
    const over = [];
    let k = 0;
    for (const row of data.pages[page - 1]) {
      if (typeof row === 'number') { rows.push(row === 0 ? 0 : -row); continue; }
      if (!Array.isArray(row)) continue;
      rows.push(row.length);
      for (const [, glyphs, waqf] of row) {
        if (api[k] === undefined) { problems++; console.error('page', page, 'word', k, 'missing in API'); k++; continue; }
        if (glyphs !== api[k] || waqf) over.push(waqf ? [k, glyphs, waqf] : [k, glyphs]);
        k++;
      }
    }
    if (k !== api.length) { problems++; console.error('page', page, 'words', k, 'vs API', api.length); }
    layout[page] = [rows, over];
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
if (problems) throw new Error(problems + ' mismatches, nothing written');

// 114 code points of the KFGQPC « Surah Header » font, in the order of its cmap (surah 22 first, then 23…114, then 1…21)
const SH = [0xfb51, 0xfb52, 0xfb54, 0xfb55, 0xfb57, 0xfb58, 0xfb5a, 0xfb5b, 0xfb5d, 0xfb5e, 0xfb60, 0xfb61, 0xfb63, 0xfb64, 0xfb66, 0xfb67, 0xfb69, 0xfb6a, 0xfb6c, 0xfb6d, 0xfb6f, 0xfb70, 0xfb72, 0xfb73, 0xfb75, 0xfb76, 0xfb78, 0xfb79, 0xfb7b, 0xfb7c, 0xfb7e, 0xfb7f, 0xfb81, 0xfb82, 0xfb84, 0xfb85, 0xfb87, 0xfb88, 0xfb8a, 0xfb8b, 0xfb8d, 0xfb8e, 0xfb90, 0xfb91, 0xfb93, 0xfb94, 0xfb96, 0xfb97, 0xfb99, 0xfb9a, 0xfb9c, 0xfb9d, 0xfb9f, 0xfba0, 0xfba2, 0xfba3, 0xfba5, 0xfba6, 0xfba8, 0xfba9, 0xfbab, 0xfbac, 0xfbae, 0xfbaf, 0xfbb1, 0xfbb2, 0xfbb4, 0xfbb5, 0xfbb7, 0xfbb8, 0xfbba, 0xfbbb, 0xfbbd, 0xfbbe, 0xfbc0, 0xfbc1, 0xfbd3, 0xfbd4, 0xfbd6, 0xfbd7, 0xfbd9, 0xfbda, 0xfbdc, 0xfbdd, 0xfbdf, 0xfbe0, 0xfbe2, 0xfbe3, 0xfbe5, 0xfbe6, 0xfbe8, 0xfbe9, 0xfbeb, 0xfc45, 0xfc46, 0xfc47, 0xfc4a, 0xfc4b, 0xfc4e, 0xfc4f, 0xfc51, 0xfc52, 0xfc53, 0xfc55, 0xfc56, 0xfc58, 0xfc5a, 0xfc5b, 0xfc5c, 0xfc5d, 0xfc5e, 0xfc61, 0xfc62, 0xfc64];
if (SH.length !== 114) throw new Error('surah header codes: ' + SH.length);

const body = Object.entries(layout).map(([p, [rows, over]]) => `  ${p}: [${JSON.stringify(rows)}, ${JSON.stringify(over)}],`).join('\n');
writeFileSync(new URL('../src/data/quran/layout.ts', import.meta.url), `// GÉNÉRÉ par scripts/gen-layout.mjs, ne pas modifier à la main.
// Mise en page 1405 H des 604 pages : pour chaque page [rangées, écarts].
// rangées : nombre > 0 = ligne de texte de N mots ; 0 = basmala ; nombre < 0 = cartouche de la sourate -N.
// écarts : [indice du mot dans la page, glyphes 1405 H si différents de l'API (code_v2), signe d'arrêt 1405 H éventuel].

export type PageLayout = [rows: number[], overrides: ([number, string] | [number, string, string])[]];

export const LAYOUT: Record<number, PageLayout> = {
${body}
};

/** Code points de la police « Surah Header » (KFGQPC) : sourate s ≥ 22 → s-22, sourate s ≤ 21 → s+92. */
export const SURAH_HEADER_CODES = [${SH.map((c) => '0x' + c.toString(16)).join(', ')}] as const;
export const surahHeaderGlyph = (surah: number): string => String.fromCodePoint(SURAH_HEADER_CODES[surah >= 22 ? surah - 22 : surah + 92]);
`);
console.log('layout written:', Object.keys(layout).length, 'pages');
