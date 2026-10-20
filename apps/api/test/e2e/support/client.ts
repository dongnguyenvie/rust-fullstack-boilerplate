import { randomUUID } from 'node:crypto';
import { createClient } from 'graphql-ws';
import WebSocket from 'ws';

export interface GqlError {
  message: string;
  extensions?: { code?: string; [key: string]: unknown };
}

export interface GqlResult<T = any> {
  data: T | null;
  errors?: GqlError[];
}

/** One caller of the API: its own forwarded IP (rate-limit key) and, once signed in, its bearer token. */
export class Client {
  accessToken: string | null = null;
  refreshToken: string | null = null;
  userId: string | null = null;
  readonly deviceId = randomUUID();
  private readonly sockets: Array<{ dispose: () => void }> = [];

  constructor(
    readonly baseUrl: string,
    readonly ip: string,
  ) {}

  /** POST /graphql; resolves with `{ data, errors }` and never throws on a GraphQL error. */
  async request<T = any>(query: string, variables?: Record<string, unknown>): Promise<GqlResult<T>> {
    const response = await fetch(`${this.baseUrl}/graphql`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': this.ip,
        ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}),
      },
      body: JSON.stringify({ query, variables }),
    });
    return (await response.json()) as GqlResult<T>;
  }

  /** Like `request`, but a GraphQL error fails the test with its message. */
  async ok<T = any>(query: string, variables?: Record<string, unknown>): Promise<T> {
    const result = await this.request<T>(query, variables);
    if (result.errors?.length || !result.data)
      throw new Error(`GraphQL failed: ${JSON.stringify(result.errors)}`);
    return result.data;
  }

  /** `extensions.code` of the first error, or null when the operation succeeded. */
  async errorCode(query: string, variables?: Record<string, unknown>): Promise<string | null> {
    const result = await this.request(query, variables);
    return result.errors?.[0]?.extensions?.code ?? (result.errors?.length ? 'ERROR' : null);
  }

  /** Opens a graphql-ws subscription; `next(n)` waits for the n-th payload. */
  subscribe<T = any>(query: string, variables?: Record<string, unknown>) {
    const client = createClient({
      url: this.baseUrl.replace(/^http/, 'ws') + '/graphql',
      webSocketImpl: WebSocket,
      connectionParams: { accessToken: this.accessToken },
      retryAttempts: 0,
      lazy: false,
    });
    const received: T[] = [];
    const waiters: Array<() => void> = [];
    let failure: unknown = null;
    const dispose = client.subscribe<T>(
      { query, variables },
      {
        next: (value) => {
          received.push(value.data as T);
          waiters.splice(0).forEach((wake) => wake());
        },
        error: (error) => {
          failure = error;
          waiters.splice(0).forEach((wake) => wake());
        },
        complete: () => undefined,
      },
    );
    const handle = {
      dispose: () => {
        dispose();
        void client.dispose();
      },
      received,
      /** Resolves with the n-th (1-based) payload or rejects after `timeoutMs`. */
      async next(n = 1, timeoutMs = 10_000): Promise<T> {
        const deadline = Date.now() + timeoutMs;
        while (received.length < n) {
          if (failure) throw new Error(`Subscription failed: ${JSON.stringify(failure)}`);
          const left = deadline - Date.now();
          if (left <= 0)
            throw new Error(`Subscription received ${received.length} of ${n} payloads in ${timeoutMs}ms`);
          await new Promise<void>((resolve) => {
            waiters.push(resolve);
            setTimeout(resolve, left);
          });
        }
        return received[n - 1] as T;
      },
    };
    this.sockets.push(handle);
    return handle;
  }

  dispose() {
    this.sockets.forEach((socket) => socket.dispose());
  }
}
