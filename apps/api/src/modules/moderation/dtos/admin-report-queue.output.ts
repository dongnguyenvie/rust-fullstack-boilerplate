import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { ReportQueueItem } from './moderation.dto';

@ObjectType()
export class AdminReportQueueOutput {
  @Field(() => [ReportQueueItem])
  data: ReportQueueItem[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
