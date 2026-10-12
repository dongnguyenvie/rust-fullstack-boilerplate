import { Field, ObjectType } from '@nestjs/graphql';
import { AppealQueueItem } from './appeal.dto';

@ObjectType()
export class AdminDecideBanAppealOutput {
  @Field(() => AppealQueueItem)
  appeal: AppealQueueItem;
}
