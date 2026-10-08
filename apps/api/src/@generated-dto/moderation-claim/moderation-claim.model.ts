import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { QueueItemType } from '@modules/moderation/moderation.constants';

@ObjectType()
export class ModerationClaim {
  @Field(() => ID, { nullable: false })
  id!: string;

  /**
   * PHOTO (a `photo_reviews` id) | REPORT (a `reports` id) | VERIFICATION (a `verification_requests` id)
   */
  @Field(() => QueueItemType, {
    description:
      'PHOTO (a `photo_reviews` id) | REPORT (a `reports` id) | VERIFICATION (a `verification_requests` id)',
    nullable: false,
  })
  itemType!: string;

  @Field(() => String, { nullable: false })
  itemId!: string;

  @Field(() => String, { nullable: false })
  moderatorId!: string;

  @Field(() => Date, { nullable: false })
  expiresAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;
}
