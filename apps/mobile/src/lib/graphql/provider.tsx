import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Provider } from 'urql';
import { sessionStore, useSessionState } from '@/features/session';
import { createGraphqlClient } from './client';

/** urql provider; swaps in a new client (empty cache) when the member signs in or out. */
export function GraphqlProvider({ children }: { children: ReactNode }) {
  const { status } = useSessionState();
  const [client, setClient] = useState(createGraphqlClient);
  const settled = useRef<typeof status | null>(null);

  useEffect(() => {
    sessionStore.bootstrap();
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    if (settled.current && settled.current !== status) setClient(createGraphqlClient());
    settled.current = status;
  }, [status]);

  return <Provider value={client}>{children}</Provider>;
}
