import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { MarketingConsentSource } from '@modules/notifications/marketing/marketing.constants';

@ObjectType()
export class EmailSuppression {
  @Field(() => ID, { nullable: false })
  emailHash!: string;

  /**
   * BOUNCE or COMPLAINT.
   */
  @Field(() => MarketingConsentSource, { description: 'BOUNCE or COMPLAINT.', nullable: false })
  reason!: string;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
