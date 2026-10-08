import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class NotificationPreference {
  @Field(() => ID, { nullable: false })
  userId!: string;

  @Field(() => Boolean, { defaultValue: true, nullable: false })
  newMatch!: boolean;

  @Field(() => Boolean, { defaultValue: true, nullable: false })
  newMessage!: boolean;

  @Field(() => Boolean, { defaultValue: true, nullable: false })
  superLike!: boolean;

  @Field(() => Boolean, { defaultValue: true, nullable: false })
  accountUpdates!: boolean;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
