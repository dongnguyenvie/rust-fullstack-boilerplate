import { Field, InputType, ObjectType } from '@nestjs/graphql';
import { IsBoolean, IsOptional } from 'class-validator';

@ObjectType()
export class NotificationPreferences {
  @Field() newMatch: boolean;
  @Field() newMessage: boolean;
  @Field() superLike: boolean;
  @Field() accountUpdates: boolean;
}

/** NTF-13: only the given toggles change. */
@InputType()
export class UpdateNotificationPreferencesInput {
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() newMatch?: boolean;
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() newMessage?: boolean;
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() superLike?: boolean;
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() accountUpdates?: boolean;
}
