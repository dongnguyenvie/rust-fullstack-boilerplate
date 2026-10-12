import { Field, ObjectType } from '@nestjs/graphql';
import { ReportQueueItem } from './moderation.dto';

@ObjectType()
export class AdminResolveReportOutput {
  @Field(() => ReportQueueItem)
  report: ReportQueueItem;
}
