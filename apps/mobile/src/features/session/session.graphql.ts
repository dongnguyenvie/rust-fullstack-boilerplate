import { graphql } from '@/graphql';

export const SignOutMutation = graphql(`
  mutation SignOut {
    signOut {
      ok
    }
  }
`);

// Sent by `lib/graphql/refresh.ts` with a plain fetch (it runs inside the auth exchange, spec ACC-40),
// so it is printed to a string there; the payload also refreshes the member snapshot (ACC-92).
export const RefreshSessionMutation = graphql(`
  mutation RefreshSession($input: RefreshSessionInput!) {
    refreshSession(input: $input) {
      session {
        accessToken
        refreshToken
        needsConsent
        user {
          id
          email
          name
          status
        }
      }
    }
  }
`);
