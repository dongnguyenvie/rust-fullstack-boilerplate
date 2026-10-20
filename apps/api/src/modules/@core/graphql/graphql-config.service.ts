import { DateTimeScalar } from '@shared/scalars/time.scalars';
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

/** The access token in `connectionParams`: `headers.Authorization`, `Authorization` or `accessToken`. */
function bearerFrom(params: Record<string, any> | undefined): string | null {
  const headers = params?.headers ?? {};
  const raw =
    headers.Authorization ?? headers.authorization ?? params?.Authorization ?? params?.authorization;
  if (typeof raw === 'string' && raw.trim()) return raw.replace(/^Bearer\s+/i, '').trim();
  return typeof params?.accessToken === 'string' && params.accessToken ? params.accessToken : null;
}

/** A request-shaped object for a subscription operation: upgrade headers plus the `connectionParams` ones. */
function socketRequest(ctx: any) {
  const upgrade = ctx?.extra?.request ?? {};
  const params = ctx?.connectionParams ?? {};
  const token = bearerFrom(params);
  const headers: Record<string, unknown> = { ...upgrade.headers, ...(params.headers ?? {}) };
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === 'authorization' && key !== 'authorization') delete headers[key];
  }
  if (token) headers.authorization = `Bearer ${token}`;
  return { headers, connectionParams: params };
}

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
      // Over HTTP the argument is `{ req, res }`. Over graphql-ws it is the socket context, where
      // there is no HTTP request per operation, so build one from the upgrade request and the
      // `connectionParams` access token for the guards to read (ENG-20, ENG-21).
      context: (ctx: any) => {
        if (ctx?.connectionParams !== undefined || ctx?.extra) return { req: socketRequest(ctx) };
        return { req: ctx.req, res: ctx.res };
      },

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
          extensions: {
            ...extensions,
            code,
            status,
            ...(originalError === undefined ? {} : { originalError }),
          },
        };
      },

      // Subscriptions via graphql-ws (modern protocol)
      subscriptions: {
        'graphql-ws': {
          // Refuse a socket that carries no access token; the member guard on each
          // subscription then verifies it and the live session.
          onConnect: (ctx: any) => Boolean(bearerFrom(ctx?.connectionParams)),
        },
      },
    };
  }
}
