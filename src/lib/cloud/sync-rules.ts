// What to do with the two copies at sign-in or reload. Pure rule, used by sync.ts.
export type SyncChoice = 'pull' | 'push' | 'ask';

export function chooseSync({ localHasData, remoteHasData, sameAccount, remoteNewer }: { localHasData: boolean; remoteHasData: boolean; sameAccount: boolean; remoteNewer: boolean }): SyncChoice {
  // fresh or cleared device: take the account's copy. A device already linked to an account that follows no surah is NOT
  // « empty »: its settings (riwaya, zoom…) must survive a reload.
  if (!localHasData && (remoteHasData || !sameAccount)) return 'pull';
  if (!remoteHasData && localHasData) return 'push';
  if (sameAccount) return remoteNewer ? 'pull' : 'push';
  return 'ask';
}
