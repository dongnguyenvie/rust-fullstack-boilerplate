import { Field, InputType } from '@nestjs/graphql';
import { Validate } from 'class-validator';
import { CalendarDateScalar } from '@shared/scalars/time.scalars';
import { IsDateOnly } from '@shared/validators/is-date-only.validator';

@InputType()
export class ConfirmBirthdayInput {
  @Field(() => CalendarDateScalar) @Validate(IsDateOnly) birthday: string;
}
