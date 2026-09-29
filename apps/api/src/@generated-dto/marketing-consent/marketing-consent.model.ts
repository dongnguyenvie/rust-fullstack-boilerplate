import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class MarketingConsent {
  @Field(() => ID, { nullable: false })
  userId!: string;

  @Field(() => Boolean, { defaultValue: false, nullable: false })
  optIn!: boolean;

  @Field(() => String, { nullable: false })
  source!: string;

  @Field(() => Date, { nullable: false })
  changedAt!: Date;
}
