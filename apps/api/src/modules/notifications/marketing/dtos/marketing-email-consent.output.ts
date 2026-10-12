import { Field, ObjectType } from '@nestjs/graphql';
import { MarketingEmailConsent } from './marketing.dto';

@ObjectType()
export class MarketingEmailConsentOutput {
  @Field(() => MarketingEmailConsent) consent: MarketingEmailConsent;
}
