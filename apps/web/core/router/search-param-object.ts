export type SearchParamValue = string | number | boolean | string[] | number[] | boolean[];
export type SearchParamObject = Record<string, SearchParamValue>;

/** Values are percent-encoded individually in `stringifySearchParam`, so a value
 * containing `,`, `:` or `|` never collides with the field/array delimiters. */
function decodeValue(value: string): string {
  const trimmed = value.trim();
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

function parsePairs(input: string): SearchParamObject {
  const entries: [string, SearchParamValue][] = [];
  for (const rawPair of input.split(',')) {
    const pair = rawPair.trim();
    const separatorIndex = pair.indexOf(':');
    if (separatorIndex <= 0) continue;

    const key = pair.slice(0, separatorIndex);
    const rest = pair.slice(separatorIndex + 1);

    if (rest.startsWith('s:')) entries.push([key, decodeValue(rest.slice(2))]);
    else if (rest.startsWith('n:')) entries.push([key, Number(rest.slice(2))]);
    else if (rest.startsWith('b:')) entries.push([key, rest.slice(2).trim() === 'true']);
    else if (rest.startsWith('an:')) entries.push([key, rest.slice(3).split('|').map(Number)]);
    else if (rest.startsWith('ab:')) {
      entries.push([key, rest.slice(3).split('|').map((item) => item.trim() === 'true')]);
    } else if (rest.startsWith('a:')) {
      entries.push([key, rest.slice(2).split('|').map(decodeValue)]);
    } else if (!rest.match(/^(s|n|b|a|an|ab):/)) {
      entries.push([key, decodeValue(rest)]);
    }
  }
  return Object.fromEntries(entries);
}

/**
 * Parse the compact `key:type:value` format stored in the `q` query parameter.
 *
 * `value` is normally already single-decoded (by `URLSearchParams`/the router),
 * so it's parsed as-is first — each value's own percent-encoding is undone
 * field-by-field via `decodeValue`. Only if that yields nothing is `value`
 * treated as still carrying the outer encoding from `generateSearchQueryString`
 * (e.g. a pasted link) and decoded once before retrying, so a single whole-string
 * decode never runs ahead of the per-value split and re-exposes raw `,`/`:`/`|`.
 */
export function parseSearchParam(value: string): SearchParamObject {
  if (!value) return {};

  const direct = parsePairs(value);
  if (Object.keys(direct).length > 0) return direct;

  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return {};
  }
  return parsePairs(decoded);
}

/** Remove values that should not be persisted in a shareable URL. */
export function cleanSearchParamObject(obj: SearchParamObject): SearchParamObject {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => {
      if (Array.isArray(value)) return value.length > 0;
      return value !== undefined && value !== null && value !== '';
    }),
  ) as SearchParamObject;
}

export function isManagedSearchParam(value: string | null): boolean {
  return !value || Object.keys(cleanSearchParamObject(parseSearchParam(value))).length > 0;
}

/** Convert a typed object into the compact representation used by `q`. */
export function stringifySearchParam(obj: SearchParamObject): string {
  return Object.entries(cleanSearchParamObject(obj))
    .map(([key, value]) => {
      if (Array.isArray(value)) {
        if (value.every((item) => typeof item === 'number')) return `${key}:an:${value.join('|')}`;
        if (value.every((item) => typeof item === 'boolean')) return `${key}:ab:${value.join('|')}`;
        return `${key}:a:${value.map((item) => encodeURIComponent(String(item))).join('|')}`;
      }
      if (typeof value === 'number') return `${key}:n:${value}`;
      if (typeof value === 'boolean') return `${key}:b:${value}`;
      return `${key}:s:${encodeURIComponent(String(value))}`;
    })
    .join(',');
}

export function generateSearchQueryString(params: SearchParamObject): string {
  if (typeof params !== 'object' || params === null) return '';
  return encodeURIComponent(stringifySearchParam(params));
}

export function readQueryParamsFromUrl(): SearchParamObject {
  if (typeof window === 'undefined') return {};
  const value = new URLSearchParams(window.location.search).get('q');
  return value ? parseSearchParam(value) : {};
}

export function generateUrlWithQueryParams(params: SearchParamObject, path?: string): string {
  if (typeof window === 'undefined') return '';
  const queryString = generateSearchQueryString(params);
  const targetPath = path ?? window.location.pathname;
  return `${window.location.origin}${targetPath}${queryString ? `?q=${queryString}` : ''}`;
}
