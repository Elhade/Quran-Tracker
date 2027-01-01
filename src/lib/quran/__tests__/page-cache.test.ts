import { describe, expect, it } from 'vitest';
import { pagesToEvict } from '../qpc';

describe('cache des pages', () => {
  it('ne retire rien sous la limite', () => { expect(pagesToEvict(['a', 'b'], ['a', 'b'], 2)).toEqual([]); });
  it('retire les plus anciennes, celles sans ordre connu d’abord', () => {
    expect(pagesToEvict(['b', 'vieille', 'a', 'c'], ['a', 'b', 'c'], 2)).toEqual(['vieille', 'a']);
  });
});
