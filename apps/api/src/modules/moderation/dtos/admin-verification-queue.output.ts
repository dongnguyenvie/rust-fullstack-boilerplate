import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { VerificationQueueItem } from './verification.dto';

@ObjectType()
export class AdminVerificationQueueOutput {
  @Field(() => [VerificationQueueItem])
  data: VerificationQueueItem[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
