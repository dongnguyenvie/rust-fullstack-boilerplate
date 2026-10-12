import { Field, ObjectType } from '@nestjs/graphql';
import { NotificationPreferences } from './notification.dto';

@ObjectType()
export class UpdateNotificationPreferencesOutput {
  @Field(() => NotificationPreferences) preferences: NotificationPreferences;
}
