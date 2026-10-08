import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { ContactKind } from '@modules/safety/safety.constants';

@ObjectType()
export class ContactBlock {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  ownerId!: string;

  @Field(() => ContactKind, { nullable: false })
  kind!: string;

  /**
   * SHA-256 hex of "<pepper>:<kind>:<value>" computed on the device.
   */
  @Field(() => String, {
    description: 'SHA-256 hex of "<pepper>:<kind>:<value>" computed on the device.',
    nullable: false,
  })
  hash!: string;

  @Field(() => String, { nullable: false })
  pepperVersion!: string;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
