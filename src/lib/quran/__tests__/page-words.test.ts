import { describe, expect, it } from 'vitest';
import { build } from '../qpc';

const verse = (key: string, words: [glyph: string, page: number, line: number][]) => ({
  verse_key: key, verse_number: Number(key.split(':')[1]), juz_number: 7, hizb_number: 13,
  words: words.map(([code_v2, v2_page, line_number], i) => ({ code_v2, v2_page, line_number, char_type_name: 'word', position: i + 1 })),
});

describe('mots d’une page', () => {
  // page 121 : le verset 5:77 est dessiné par la police de la page 120, à la ligne 14 de celle-ci
  const page = build(121, [verse('5:77', [['a', 120, 14]]), verse('5:78', [['b', 121, 1]])]);
  const words = page.lines.flatMap((l) => l.words);
  it('garde l’ordre des versets, quel que soit le numéro de ligne', () => { expect(words.map((w) => w.glyph)).toEqual(['a', 'b']); });
  it('retient la police des mots venus d’une page voisine', () => { expect(words.map((w) => w.fontPage)).toEqual([120, undefined]); });
});
