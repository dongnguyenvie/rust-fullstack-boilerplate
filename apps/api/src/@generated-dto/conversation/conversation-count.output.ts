import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';

@ObjectType()
export class ConversationCount {
  @Field(() => Int, { nullable: false })
  members?: number;

  @Field(() => Int, { nullable: false })
  messages?: number;

  @Field(() => Int, { nullable: false })
  calls?: number;
}
