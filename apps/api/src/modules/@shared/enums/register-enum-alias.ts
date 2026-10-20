import { registerEnumType } from '@nestjs/graphql';

/**
 * ENG-104: keeps a published GraphQL enum name after its enum was merged into
 * another. Nest maps one enum object to one GraphQL name, so the alias is a
 * copy of the canonical enum registered under the old name; TypeScript sees the
 * canonical members (`CampaignLocale.EN` is `Locale.EN`), so no cast is needed
 * between the two. New fields use the canonical enum.
 */
export function registerEnumAlias<T extends Record<string, string>>(
  canonical: T,
  name: string,
  description?: string,
): T {
  const alias = { ...canonical };
  registerEnumType(alias, { name, description });
  return alias;
}
