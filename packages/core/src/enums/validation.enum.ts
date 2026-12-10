/**
 * Validation vocabularies. Not stored; the Rust API mirrors them in enums.rs and sends them on the
 * wire.
 */

/**
 * The rule a field broke: `code` of each `errors[]` member of a `VALIDATION_FAILED` problem
 * (ENG-585, ENG-598). Clients translate a field error by this code and its `location`, never by its
 * `message`.
 */
export enum ValidationRule {
  REQUIRED = 'REQUIRED',
  LENGTH = 'LENGTH',
  RANGE = 'RANGE',
  PATTERN = 'PATTERN',
  EMAIL = 'EMAIL',
  PHONE = 'PHONE',
  UUID = 'UUID',
  URL = 'URL',
  ENUM = 'ENUM',
  TYPE = 'TYPE',
  UNIQUE = 'UNIQUE',
  EXISTS = 'EXISTS',
  INVALID = 'INVALID',
}
