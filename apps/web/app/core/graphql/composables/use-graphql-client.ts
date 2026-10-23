import { getActiveClient, type Client } from 'villus';

/**
 * The member villus client the graphql plugin installed, for imperative calls
 * (`client.executeQuery({ query: XDocument })`, no type arguments: the document
 * carries them). Call it during setup; the client it returns also works later,
 * from event callbacks and timers (ENG-431).
 */
export function useGraphQLClient(): Client {
  return getActiveClient();
}
