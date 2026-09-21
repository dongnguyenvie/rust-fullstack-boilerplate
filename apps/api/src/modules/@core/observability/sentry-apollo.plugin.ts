import { ApolloServerPlugin } from '@apollo/server';
import { unwrapResolverError } from '@apollo/server/errors';
import { Plugin } from '@nestjs/apollo';
import { GraphQLError } from 'graphql';
import { captureError } from './capture-error';

/**
 * ENG-2: reports resolver errors. Parse and validation failures (no resolver
 * error behind them) and anything `isExpectedError` are skipped.
 */
@Plugin()
export class SentryApolloPlugin implements ApolloServerPlugin {
  async requestDidStart() {
    return {
      async didEncounterErrors(requestContext: any) {
        const req = requestContext.contextValue?.req;
        for (const error of requestContext.errors as readonly GraphQLError[]) {
          if (!error.originalError) continue;
          captureError(unwrapResolverError(error), {
            userId: req?.user?.id ?? req?.user?.sub,
            requestId: req?.id,
            operationName: requestContext.operationName ?? requestContext.request?.operationName,
          });
        }
      },
    };
  }
}
