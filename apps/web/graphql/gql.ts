/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "query ApiHealth {\n  gqlHealth\n}": typeof types.ApiHealthDocument,
    "query LegalDocument($type: LegalDocumentType!, $locale: LegalLocale!) {\n  legalDocument(type: $type, locale: $locale) {\n    id\n    type\n    locale\n    version\n    content\n    publishedAt\n  }\n}": typeof types.LegalDocumentDocument,
    "query PublicAppStatus($platform: DevicePlatform!, $version: String!) {\n  appStatus(platform: $platform, version: $version) {\n    maintenance {\n      enabled\n      messageEn\n      messageVi\n      endsAt\n    }\n  }\n}": typeof types.PublicAppStatusDocument,
    "mutation SubmitSupportRequest($input: SubmitSupportRequestInput!) {\n  submitSupportRequest(input: $input) {\n    id\n  }\n}": typeof types.SubmitSupportRequestDocument,
};
const documents: Documents = {
    "query ApiHealth {\n  gqlHealth\n}": types.ApiHealthDocument,
    "query LegalDocument($type: LegalDocumentType!, $locale: LegalLocale!) {\n  legalDocument(type: $type, locale: $locale) {\n    id\n    type\n    locale\n    version\n    content\n    publishedAt\n  }\n}": types.LegalDocumentDocument,
    "query PublicAppStatus($platform: DevicePlatform!, $version: String!) {\n  appStatus(platform: $platform, version: $version) {\n    maintenance {\n      enabled\n      messageEn\n      messageVi\n      endsAt\n    }\n  }\n}": types.PublicAppStatusDocument,
    "mutation SubmitSupportRequest($input: SubmitSupportRequestInput!) {\n  submitSupportRequest(input: $input) {\n    id\n  }\n}": types.SubmitSupportRequestDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query ApiHealth {\n  gqlHealth\n}"): (typeof documents)["query ApiHealth {\n  gqlHealth\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query LegalDocument($type: LegalDocumentType!, $locale: LegalLocale!) {\n  legalDocument(type: $type, locale: $locale) {\n    id\n    type\n    locale\n    version\n    content\n    publishedAt\n  }\n}"): (typeof documents)["query LegalDocument($type: LegalDocumentType!, $locale: LegalLocale!) {\n  legalDocument(type: $type, locale: $locale) {\n    id\n    type\n    locale\n    version\n    content\n    publishedAt\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "query PublicAppStatus($platform: DevicePlatform!, $version: String!) {\n  appStatus(platform: $platform, version: $version) {\n    maintenance {\n      enabled\n      messageEn\n      messageVi\n      endsAt\n    }\n  }\n}"): (typeof documents)["query PublicAppStatus($platform: DevicePlatform!, $version: String!) {\n  appStatus(platform: $platform, version: $version) {\n    maintenance {\n      enabled\n      messageEn\n      messageVi\n      endsAt\n    }\n  }\n}"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "mutation SubmitSupportRequest($input: SubmitSupportRequestInput!) {\n  submitSupportRequest(input: $input) {\n    id\n  }\n}"): (typeof documents)["mutation SubmitSupportRequest($input: SubmitSupportRequestInput!) {\n  submitSupportRequest(input: $input) {\n    id\n  }\n}"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;