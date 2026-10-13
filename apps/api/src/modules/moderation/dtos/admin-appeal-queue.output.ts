import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@shared/dtos/cursor-output.factory';
import { AppealQueueItem } from './appeal.dto';

@ObjectType()
export class AdminAppealQueueOutput {
  @Field(() => [AppealQueueItem])
  data: AppealQueueItem[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
