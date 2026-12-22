/** What `safariUrl` needs from `navigator`. `standalone` is Apple's own. */
export interface AppNavigator {
  standalone?: boolean;
  userAgent: string;
}

/**
 * The address that opens `url` in Safari itself, or null when a plain link
 * already does the right thing.
 *
 * Saved to an iPhone's home screen, the hub opens every outside link in a
 * window inside the app, which shares no cookies with Safari: games there
 * have no sign-in, no streak and no saved progress. `x-safari-https://` hands
 * the link to Safari instead. There is no equivalent for "the default
 * browser". Apple does not document the scheme; it is known to work from iOS
 * 17, so older versions keep the plain link.
 *
 * Pure, so it can be tested without a phone.
 */
export function safariUrl(url: string, nav: AppNavigator): string | null {
  if (nav.standalone !== true || !url.startsWith("https://")) return null;
  // iPads and Macs report no iOS version; assume a current one.
  const version = /\bOS (\d+)_/.exec(nav.userAgent)?.[1];
  if (version !== undefined && Number(version) < 17) return null;
  return `x-safari-${url}`;
}
