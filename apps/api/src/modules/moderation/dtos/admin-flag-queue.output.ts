import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { FlagQueueItem } from './moderation.dto';

@ObjectType()
export class AdminFlagQueueOutput {
  @Field(() => [FlagQueueItem])
  data: FlagQueueItem[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
