import { Field, ObjectType } from '@nestjs/graphql';
import { ReportDetail } from './moderation.dto';

@ObjectType()
export class AdminReportOutput {
  @Field(() => ReportDetail)
  report: ReportDetail;
}
