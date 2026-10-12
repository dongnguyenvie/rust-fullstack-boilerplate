import { Field, InputType } from '@nestjs/graphql';
import { IsString } from 'class-validator';

/** MKT-16: the signed token from the email link. */
@InputType()
export class UnsubscribeMarketingEmailInput {
  @Field() @IsString() token: string;
}
