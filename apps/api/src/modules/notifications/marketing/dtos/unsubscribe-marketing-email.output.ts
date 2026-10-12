import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class UnsubscribeMarketingEmailOutput {
  @Field() ok: boolean;
}
