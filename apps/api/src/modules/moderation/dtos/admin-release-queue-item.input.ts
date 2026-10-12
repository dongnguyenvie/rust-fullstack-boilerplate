import { Field, ID, InputType } from '@nestjs/graphql';
import { IsEnum, IsUUID } from 'class-validator';
import { QueueItemType } from '../moderation.constants';

@InputType()
export class AdminReleaseQueueItemInput {
  @Field(() => QueueItemType)
  @IsEnum(QueueItemType)
  type: QueueItemType;

  @Field(() => ID)
  @IsUUID()
  id: string;
}
