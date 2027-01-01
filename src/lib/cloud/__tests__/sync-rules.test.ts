import { describe, expect, it } from 'vitest';
import { chooseSync } from '../sync-rules';

const on = (localHasData: boolean, remoteHasData: boolean, sameAccount: boolean, remoteNewer = false) => chooseSync({ localHasData, remoteHasData, sameAccount, remoteNewer });

describe('choix à la reconnexion', () => {
  it('appareil neuf ou vidé : prend la copie du compte', () => {
    expect(on(false, true, false)).toBe('pull');
    expect(on(false, true, true)).toBe('pull');
    expect(on(false, false, false)).toBe('pull');
  });
  it('compte sans sourate sur un appareil déjà lié : garde les réglages locaux, sauf copie plus récente', () => {
    expect(on(false, false, true)).toBe('push');
    expect(on(false, false, true, true)).toBe('pull');
  });
  it('sinon : le plus récent, ou la question quand les deux viennent d’ailleurs', () => {
    expect(on(true, false, false)).toBe('push');
    expect(on(true, true, true)).toBe('push');
    expect(on(true, true, true, true)).toBe('pull');
    expect(on(true, true, false)).toBe('ask');
  });
});
