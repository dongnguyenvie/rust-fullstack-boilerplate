import { Field, InputType } from '@nestjs/graphql';
import { IsBoolean, IsEnum } from 'class-validator';
import { MemberConsentSource } from '../marketing.constants';

@InputType()
export class SetMarketingEmailOptInInput {
  @Field() @IsBoolean() optIn: boolean;
  @Field(() => MemberConsentSource) @IsEnum(MemberConsentSource) source: MemberConsentSource;
}
