import type { Href } from 'expo-router';
import { routes } from './routes';

/**
 * Deep links (NTF-16..18): `boilerplate://matches/<id>`, `boilerplate://chats/<id>`, `boilerplate://calls/<id>` (CHA-116),
 * `boilerplate://discover` and `boilerplate://verification` (NTF-27). The link host is the first path segment.
 */
const LINK = /^(matches|chats|calls|discover|verification)(?:\/([^/?#]+))?\/?(?:[?#].*)?$/;

/**
 * ENG-391: the one map from a link to an app route, for system links (`+native-intent`) and push `data.url`;
 * null when the link is not one of ours.
 */
export function linkToRoute(link: string | null | undefined): Href | null {
  if (!link) return null;
  // `exp://host/--/chats/1` (Expo Go), `boilerplate://chats/1` and `/chats/1` all become `chats/1`.
  const rest = link
    .replace(/^.*\/--\//, '')
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/^\/+/, '');
  const found = LINK.exec(rest);
  if (!found) return null;
  const [, target, raw] = found;
  const id = raw ? decodeURIComponent(raw) : null;
  switch (target) {
    case 'discover':
      return routes.discover;
    case 'verification':
      return routes.verification;
    case 'calls':
      return id ? routes.call(id) : routes.chats;
    case 'chats':
      return id ? routes.chat(id) : routes.chats;
    default:
      return id ? routes.matchDetail(id) : routes.matches;
  }
}

/** A route as its URL path (`/chat/1`), for the system-path hook and for comparing with `usePathname()`. */
export function hrefToPath(href: Href): string {
  if (typeof href === 'string') return href;
  const params: Record<string, string> = { ...(href.params as Record<string, string> | undefined) };
  const path = href.pathname.replace(/\[([^\]]+)\]/g, (_, key: string) => {
    const value = params[key] ?? '';
    delete params[key];
    return encodeURIComponent(value);
  });
  const query = new URLSearchParams(params).toString();
  return query ? `${path}?${query}` : path;
}
