import { describe, it, expect } from 'vitest';
import { parseRiwaya, pageKey, wordId, parseWordId } from '../riwaya';

describe('riwaya', () => {
  it('absent or unknown = hafs', () => {
    expect(parseRiwaya(undefined)).toBe('hafs');
    expect(parseRiwaya(null)).toBe('hafs');
    expect(parseRiwaya('x')).toBe('hafs');
    expect(parseRiwaya('warsh')).toBe('warsh');
  });
  it('page key is per riwaya', () => {
    expect(pageKey(undefined, 5)).toBe('hafs:5');
    expect(pageKey('warsh', 5)).toBe('warsh:5');
  });
  it('word ids round-trip and reject garbage', () => {
    expect(wordId(2, 255, 7)).toBe('2:255:7');
    expect(parseWordId('2:255:7')).toEqual({ surah: 2, verse: 255, position: 7 });
    expect(parseWordId('2:255')).toBeNull();
    expect(parseWordId('115:1:1')).toBeNull();
    expect(parseWordId('2:0:1')).toBeNull();
    expect(parseWordId('a:b:c')).toBeNull();
  });
});
