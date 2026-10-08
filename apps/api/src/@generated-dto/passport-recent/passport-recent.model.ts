import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';

@ObjectType()
export class PassportRecent {
  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => String, { nullable: false })
  placeId!: string;

  @Field(() => Date, { nullable: false })
  usedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
