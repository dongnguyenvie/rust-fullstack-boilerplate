import { Field, ObjectType } from '@nestjs/graphql';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { PhotoQueueItem } from './moderation.dto';

@ObjectType()
export class AdminPhotoQueueOutput {
  @Field(() => [PhotoQueueItem])
  data: PhotoQueueItem[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
