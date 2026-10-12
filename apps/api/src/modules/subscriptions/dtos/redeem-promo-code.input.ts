import { Field, InputType } from '@nestjs/graphql';
import { IsString, MaxLength } from 'class-validator';

/** SUB-29: the code as typed; the service normalises it. */
@InputType()
export class RedeemPromoCodeInput {
  @Field() @IsString() @MaxLength(64) code: string;
}
