import { ValidatorConstraint, ValidatorConstraintInterface } from 'class-validator';
import { DATE_ONLY_FORMAT, isValidDateOnly } from '../utils/date.util';

/**
 * The `CalendarDate` scalar already rejects malformed literals at parse time. This
 * repeats the check for variables that arrive through paths the scalar does not
 * cover, so a bad day can never reach a Prisma query.
 */
@ValidatorConstraint({ name: 'isDateOnly', async: false })
export class IsDateOnly implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && isValidDateOnly(value);
  }

  defaultMessage(): string {
    return `must be a calendar day formatted as ${DATE_ONLY_FORMAT}`;
  }
}
