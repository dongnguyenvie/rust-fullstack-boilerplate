import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { DevicePlatform } from '@repo/core';
import { Locale } from '@repo/core';

@ObjectType()
export class PushToken {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  /**
   * Ties the token to a session: `Session.deviceId`.
   */
  @Field(() => String, { description: 'Ties the token to a session: `Session.deviceId`.', nullable: false })
  deviceId!: string;

  @Field(() => String, { nullable: false })
  token!: string;

  @Field(() => DevicePlatform, { nullable: false })
  platform!: string;

  /**
   * The member's app language when the token was registered.
   */
  @Field(() => Locale, {
    defaultValue: 'en',
    description: "The member's app language when the token was registered.",
    nullable: false,
  })
  locale!: string;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  lastSeenAt!: Date;

  @Field(() => Date, { nullable: true })
  disabledAt!: Date | null;
}
