import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';

@ObjectType()
export class ContactIndexState {
  @Field(() => ID, { nullable: false })
  userId!: string;

  @Field(() => String, { nullable: false })
  pepperVersion!: string;

  @Field(() => Date, { nullable: false })
  indexedAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
