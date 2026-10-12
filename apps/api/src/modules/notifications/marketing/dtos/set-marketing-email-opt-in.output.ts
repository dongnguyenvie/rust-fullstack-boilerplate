import { Field, ObjectType } from '@nestjs/graphql';
import { MarketingEmailConsent } from './marketing.dto';

@ObjectType()
export class SetMarketingEmailOptInOutput {
  @Field(() => MarketingEmailConsent) consent: MarketingEmailConsent;
}
