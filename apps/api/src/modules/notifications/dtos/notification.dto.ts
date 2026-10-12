import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class NotificationPreferences {
  @Field() newMatch: boolean;
  @Field() newMessage: boolean;
  @Field() superLike: boolean;
  @Field() accountUpdates: boolean;
}
