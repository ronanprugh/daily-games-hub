import type { Game } from "../data/games";

/** What `safariUrl` needs from `navigator`. `standalone` is Apple's own. */
export interface AppNavigator {
  standalone?: boolean;
  userAgent: string;
}

/**
 * The address that opens the game in Safari itself, or null when a plain link
 * already does the right thing.
 *
 * Saved to an iPhone's home screen, the hub opens every outside link in a
 * window inside the app, which shares no cookies with Safari: games there
 * have no sign-in, no streak and no saved progress. `x-safari-https://` hands
 * the link to Safari instead. There is no equivalent for "the default
 * browser". Apple does not document the scheme; it is known to work from iOS
 * 17, so older versions keep the plain link.
 *
 * It also skips installed apps, so a game whose app takes its link keeps the
 * plain one, which is what iOS hands to the app. Nothing here can tell whether
 * the app is installed; without it, that game opens in the window as before.
 *
 * Pure, so it can be tested without a phone.
 */
export function safariUrl(
  { url, opensApp }: Pick<Game, "url" | "opensApp">,
  nav: AppNavigator,
): string | null {
  if (opensApp) return null;
  if (nav.standalone !== true || !url.startsWith("https://")) return null;
  // iPads and Macs report no iOS version; assume a current one.
  const version = /\bOS (\d+)_/.exec(nav.userAgent)?.[1];
  if (version !== undefined && Number(version) < 17) return null;
  return `x-safari-${url}`;
}
