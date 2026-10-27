import type { LookupAddress } from 'node:dns';
import { lookup } from 'node:dns/promises';
import { request as httpRequest, type IncomingHttpHeaders, type OutgoingHttpHeaders } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';

/**
 * ENG-568: the one way the server GETs a URL a member, an admin or a third party supplied (link
 * previews, avatar imports, webhooks to a customer URL). A plain `fetch` of such a URL is SSRF: it
 * reaches the cloud metadata endpoint, localhost and the private network. Fixed provider endpoints
 * from config do not need it.
 */
export interface SafeGetOptions {
  /** Whole call, every redirect and the body included. */
  timeoutMs?: number;
  /** Body cap; a larger body (declared or streamed) fails the call. */
  maxBytes?: number;
  maxRedirects?: number;
  headers?: OutgoingHttpHeaders;
}

export interface SafeGetResponse {
  /** The URL that answered, after redirects. */
  url: string;
  status: number;
  headers: IncomingHttpHeaders;
  body: Buffer;
}

export class SafeGetError extends Error {}

/**
 * Loopback, private, CGNAT, link-local (cloud metadata), documentation, multicast, reserved, NAT64 / 6to4 /
 * Teredo. `BlockList` checks an IPv4-mapped IPv6 address (`::ffff:127.0.0.1`) against the IPv4 rules.
 */
const BLOCKED = new BlockList();
// prettier-ignore
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const)
  BLOCKED.addSubnet(net, prefix, 'ipv4');
// prettier-ignore
for (const [net, prefix] of [
  ['::', 127], ['64:ff9b::', 96], ['100::', 64], ['2001::', 32], ['2001:db8::', 32],
  ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
] as const)
  BLOCKED.addSubnet(net, prefix, 'ipv6');

const PORTS = new Set(['', '80', '443']);

export async function safeGet(rawUrl: string, options: SafeGetOptions = {}): Promise<SafeGetResponse> {
  const { timeoutMs = 8000, maxBytes = 1_000_000, maxRedirects = 3, headers = {} } = options;
  const signal = AbortSignal.timeout(timeoutMs);
  let url = new URL(rawUrl);
  for (let hop = 0; ; hop++) {
    // Every hop is checked again: a public URL may redirect to http://169.254.169.254/.
    const pinned = await resolvePublic(url);
    const response = await get(url, pinned, headers, maxBytes, signal);
    const location = response.headers.location;
    if (response.status < 300 || response.status >= 400 || !location) return { url: url.href, ...response };
    if (hop >= maxRedirects) throw new SafeGetError(`More than ${maxRedirects} redirects`);
    url = new URL(location, url);
  }
}

/** One vetted address for the URL's host: every address the name resolves to must be public. */
async function resolvePublic(url: URL): Promise<LookupAddress> {
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new SafeGetError(`Refused scheme ${url.protocol}`);
  if (url.username || url.password || !PORTS.has(url.port))
    throw new SafeGetError(`Refused URL ${url.origin}`);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const family = isIP(host);
  const records = family ? [{ address: host, family }] : await lookup(host, { all: true });
  const [first] = records;
  if (!first || records.some((r) => BLOCKED.check(r.address, r.family === 6 ? 'ipv6' : 'ipv4')))
    throw new SafeGetError(`Refused address for ${host}`);
  return first;
}

/** One GET whose socket connects to `pinned`, never to a second lookup of the name (DNS rebinding). */
function get(
  url: URL,
  pinned: LookupAddress,
  headers: OutgoingHttpHeaders,
  maxBytes: number,
  signal: AbortSignal,
): Promise<Omit<SafeGetResponse, 'url'>> {
  const pin: LookupFunction = (_host, opts, done) =>
    opts.all ? done(null, [pinned]) : done(null, pinned.address, pinned.family);
  return new Promise((resolve, reject) => {
    const tooLarge = () => new SafeGetError(`Body over ${maxBytes} bytes`);
    const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const req = send(url, { method: 'GET', headers, signal, lookup: pin, agent: false }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400) {
        res.resume();
        return resolve({ status, headers: res.headers, body: Buffer.alloc(0) });
      }
      if (Number(res.headers['content-length']) > maxBytes) {
        res.destroy();
        return reject(tooLarge());
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > maxBytes) {
          res.destroy();
          return reject(tooLarge());
        }
        chunks.push(chunk);
      });
      res.on('end', () => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end();
  });
}
