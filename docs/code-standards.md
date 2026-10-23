# Code standards

## Enum-backed Prisma fields

Use `@FieldType` only for a closed vocabulary whose writes are already typed or
folded fail-closed, and whose stored rows are known to be inside the enum.
If either side is not true, keep the Prisma column as GraphQL `String` and type
the writer first.

When an enum value intentionally differs from its member name, document why near
the enum or the schema field. GraphQL sends enum member names over the wire, but
the database stores enum values.

Do not point `@FieldType({ from })` at service files. Use pure vocabulary files
or `@repo/core` so generated DTO imports do not pull Nest providers into model
definitions.

## Client enum rule W1

Values read from GraphQL must be compared with enums generated from the schema
(on the web: imported from `~/graphql`, generated in `apps/web/app/graphql/__generated__/graphql.ts`). Use `@repo/core` enums
on a client only for values the client creates locally, or for enums where member
name and value are identical.

Any enum whose stored value differs from its GraphQL wire name (for example a
`RoleName` or `PermissionKey`) must be compared against the generated enum.
