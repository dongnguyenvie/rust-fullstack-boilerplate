import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ContactKind } from '@modules/safety/safety.constants';

@ObjectType()
export class ContactIdentityHash {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => ContactKind, { nullable: false })
  kind!: string;

  @Field(() => String, { nullable: false })
  hash!: string;

  @Field(() => String, { nullable: false })
  pepperVersion!: string;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
