import { Field, ObjectType } from '@nestjs/graphql';
import { NotificationPreferences } from './notification.dto';

@ObjectType()
export class NotificationPreferencesOutput {
  @Field(() => NotificationPreferences) preferences: NotificationPreferences;
}
