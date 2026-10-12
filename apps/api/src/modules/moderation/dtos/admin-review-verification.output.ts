import { Field, ObjectType } from '@nestjs/graphql';
import { VerificationQueueItem } from './verification.dto';

@ObjectType()
export class AdminReviewVerificationOutput {
  @Field(() => VerificationQueueItem)
  item: VerificationQueueItem;
}
