import { Field, ObjectType } from '@nestjs/graphql';
import { FlagQueueItem } from './moderation.dto';

@ObjectType()
export class AdminDismissFlagOutput {
  @Field(() => FlagQueueItem)
  flag: FlagQueueItem;
}
