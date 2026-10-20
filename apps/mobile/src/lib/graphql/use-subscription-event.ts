import { useEffect, useRef } from 'react';
import { useClient, type AnyVariables, type DocumentInput } from 'urql';

type Args<Data, Variables extends AnyVariables> = {
  query: DocumentInput<Data, Variables>;
  variables?: Variables;
  pause?: boolean;
};

/**
 * Calls `onData` for every subscription result, outside render. urql's `useSubscription` runs its handler
 * inside a state updater, so a handler that touches a store or another component's state updates that
 * component while this one renders ("Cannot update a component while rendering a different component").
 */
export function useSubscriptionEvent<Data, Variables extends AnyVariables = AnyVariables>(
  { query, variables, pause }: Args<Data, Variables>,
  onData: (data: Data) => void,
) {
  const client = useClient();
  const latest = useRef(onData);
  useEffect(() => {
    latest.current = onData;
  });
  const key = JSON.stringify(variables ?? {});

  useEffect(() => {
    if (pause) return;
    const { unsubscribe } = client.subscription(query, (variables ?? {}) as Variables).subscribe((result) => {
      if (result.data) latest.current(result.data);
    });
    return unsubscribe;
    // `key` stands for `variables`, which callers pass as a new object on every render.
  }, [client, query, key, pause]);
}
