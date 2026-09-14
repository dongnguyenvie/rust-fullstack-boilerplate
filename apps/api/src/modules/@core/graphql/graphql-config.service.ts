import { DateTimeScalar } from '../../@shared/scalars/time.scalars';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { HttpException, Injectable } from '@nestjs/common';
import { unwrapResolverError } from '@apollo/server/errors';
import { ConfigService } from '@nestjs/config';
import { GqlOptionsFactory } from '@nestjs/graphql';
import { join } from 'path';

/**
 * `extensions.code` for the HTTP statuses this API actually refuses with.
 * Anything absent keeps Apollo's own classification — an unmapped status is a
 * genuine server fault and should keep reading as one.
 */
const HTTP_STATUS_TO_GRAPHQL_CODE: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  410: 'GONE',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'TOO_MANY_REQUESTS',
};

/**
 * GraphQL options factory — code-first schema generation with Apollo v5.
 * Auto-generates schema.gql from decorators (@ObjectType, @Resolver, etc).
 */
@Injectable()
export class GraphqlConfigService implements GqlOptionsFactory {
  constructor(private readonly configService: ConfigService) {}

  createGqlOptions(): ApolloDriverConfig {
    const isProduction = this.configService.get<boolean>('env.isProduction');

    return {
      driver: ApolloDriver,

      // Code-first: auto-generate schema from decorators (output to project root, not src/)
      autoSchemaFile: join(process.cwd(), 'schema.gql'),
      sortSchema: true,
      buildSchemaOptions: { scalarsMap: [{ type: Date, scalar: DateTimeScalar }] },

      // Pass req/res into GQL context so guards can access them
      context: ({ req, res }: { req: Request; res: Response }) => ({
        req,
        res,
      }),

      // Introspection + sandbox in non-production
      introspection: !isProduction,
      playground: false,

      // Disable CSRF prevention in dev so browser can access Apollo Sandbox at /graphql
      csrfPrevention: isProduction,

      // Include stack traces in errors during development
      includeStacktraceInErrorResponses: !isProduction,

      // Apollo labels anything that is not a GraphQL-layer error
      // INTERNAL_SERVER_ERROR, so a NotFoundException arrived carrying
      // `status: 404` and `code: INTERNAL_SERVER_ERROR` at the same time —
      // clients keying on `code` (the documented field) read a deliberate
      // domain refusal as a server fault and retry it.
      //
      // Nest puts the real HTTP status in `extensions.status` — but only for an
      // exception whose response carries `statusCode`. The domain refusals
      // thrown with an object body (`{ code: 'QUOTE_NOT_FOR_ORDER', message }`)
      // and string-bodied `HttpException`s carry none, so they arrived as
      // INTERNAL_SERVER_ERROR with their domain code dropped (S07-05). Read the
      // status from the exception itself then, and pass an object body on as
      // `originalError` the way Nest does for the others.
      formatError: (formattedError, error) => {
        const extensions = formattedError.extensions ?? {};
        let status = typeof extensions.status === 'number' ? extensions.status : null;
        let originalError = extensions.originalError;
        if (status === null) {
          const exception = unwrapResolverError(error);
          if (exception instanceof HttpException) {
            status = exception.getStatus();
            const response = exception.getResponse();
            if (typeof response === 'object') originalError = response;
          }
        }
        const code = status === null ? null : HTTP_STATUS_TO_GRAPHQL_CODE[status];
        if (!code) return formattedError;

        return {
          ...formattedError,
          extensions: { ...extensions, code, status, ...(originalError === undefined ? {} : { originalError }) },
        };
      },

      // Subscriptions via graphql-ws (modern protocol)
      subscriptions: {
        'graphql-ws': {
          onConnect: (ctx: any) => {
            // Merge connection params headers into request for JWT extraction
            const req = ctx?.extra?.request ?? {};
            const headers = {
              ...req.headers,
              ...(ctx?.connectionParams?.headers ?? {}),
            };
            return { req: { ...req, headers } };
          },
        },
      },
    };
  }
}
