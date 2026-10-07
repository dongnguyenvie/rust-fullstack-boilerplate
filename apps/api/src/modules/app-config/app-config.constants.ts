import { registerEnumType } from '@nestjs/graphql';
import { Locale } from '@repo/core';
import { registerEnumAlias } from '@modules/@shared/enums/register-enum-alias';

/** APP-8: documents that carry a version. Community Guidelines are never accepted separately (APP-12). */
export enum LegalDocumentType {
  TERMS = 'TERMS',
  PRIVACY = 'PRIVACY',
  COMMUNITY_GUIDELINES = 'COMMUNITY_GUIDELINES',
}

registerEnumType(LegalDocumentType, { name: 'LegalDocumentType', description: 'Versioned legal document' });
/** `Locale` under its published GraphQL name (ENG-104). */
export const LegalLocale = registerEnumAlias(Locale, 'LegalLocale', 'Language of a legal document');
export type LegalLocale = Locale;

export const DEFAULT_LEGAL_LOCALE = LegalLocale.EN;

/** Version reported (and accepted) while no Terms / Privacy has been published yet. */
export const UNPUBLISHED_LEGAL_VERSION = '1';

export const APP_CONFIG_ROW_ID = 'default';
export const APP_CONFIG_CACHE_KEY = 'app-config:current';
export const APP_CONFIG_CACHE_TAG = 'app-config';
export const APP_CONFIG_CACHE_TTL_S = 60;

/** Operations that stay open during maintenance and for outdated builds (the app must be able to explain itself). */
export const APP_STATUS_EXEMPT_OPERATIONS = new Set(['appStatus', 'legalDocument', 'legalDocumentVersions']);
