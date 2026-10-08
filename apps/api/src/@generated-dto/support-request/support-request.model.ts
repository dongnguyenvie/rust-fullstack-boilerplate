import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { SupportCategory } from '@modules/support/support.constants';
import { DevicePlatform } from '@repo/core';
import { Locale } from '@repo/core';
import { SupportRequestStatus } from '@modules/support/support.constants';

@ObjectType()
export class SupportRequest {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: true })
  userId!: string | null;

  @Field(() => String, { nullable: true })
  email!: string | null;

  @Field(() => SupportCategory, { nullable: false })
  category!: string;

  @Field(() => String, { nullable: false })
  message!: string;

  @Field(() => String, { nullable: true })
  appVersion!: string | null;

  @Field(() => DevicePlatform, { nullable: true })
  platform!: string | null;

  @Field(() => Locale, { nullable: true })
  locale!: string | null;

  /**
   * APP-20b: optional screenshot, a `files` row (SUPPORT_SCREENSHOT, private) owned by the member
   */
  @Field(() => String, {
    description:
      'APP-20b: optional screenshot, a `files` row (SUPPORT_SCREENSHOT, private) owned by the member',
    nullable: true,
  })
  attachmentFileId!: string | null;

  @Field(() => SupportRequestStatus, { defaultValue: 'OPEN', nullable: false })
  status!: string;

  @Field(() => String, { nullable: true })
  adminNote!: string | null;

  @Field(() => String, { nullable: true })
  closedById!: string | null;

  @Field(() => Date, { nullable: true })
  closedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
