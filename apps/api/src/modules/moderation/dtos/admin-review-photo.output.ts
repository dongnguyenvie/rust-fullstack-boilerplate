import { Field, ObjectType } from '@nestjs/graphql';
import { PhotoQueueItem } from './moderation.dto';

@ObjectType()
export class AdminReviewPhotoOutput {
  @Field(() => PhotoQueueItem)
  item: PhotoQueueItem;
}
