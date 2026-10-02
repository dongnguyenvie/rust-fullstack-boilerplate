import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class SupportRequest {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: true })
  userId!: string | null;

  @Field(() => String, { nullable: true })
  email!: string | null;

  /**
   * ACCOUNT | BILLING | SAFETY | BUG | FEEDBACK | OTHER
   */
  @Field(() => String, {
    description: 'ACCOUNT | BILLING | SAFETY | BUG | FEEDBACK | OTHER',
    nullable: false,
  })
  category!: string;

  @Field(() => String, { nullable: false })
  message!: string;

  @Field(() => String, { nullable: true })
  appVersion!: string | null;

  @Field(() => String, { nullable: true })
  platform!: string | null;

  @Field(() => String, { nullable: true })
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

  /**
   * OPEN | CLOSED
   */
  @Field(() => String, { defaultValue: 'OPEN', description: 'OPEN | CLOSED', nullable: false })
  status!: string;

  @Field(() => String, { nullable: true })
  adminNote!: string | null;

  @Field(() => String, { nullable: true })
  closedBy!: string | null;

  @Field(() => Date, { nullable: true })
  closedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
