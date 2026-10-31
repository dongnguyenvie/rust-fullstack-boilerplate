/**
 * Swipe and Boost vocabularies (discovery.md DIS-25, DIS-102).
 * Stored as strings in the database and exposed as OpenAPI string enums by the API.
 */

/** DIS-25: what a member does with a card. */
export enum SwipeAction {
  LIKE = 'LIKE',
  PASS = 'PASS',
  SUPER_LIKE = 'SUPER_LIKE',
}

/** DIS-102: where a spent Boost came from. `PACK` is spent from the purchased balance (SUB-44). */
export enum BoostSource {
  PLAN = 'PLAN',
  PACK = 'PACK',
}
