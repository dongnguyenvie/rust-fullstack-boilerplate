import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Float } from '@nestjs/graphql';

@ObjectType()
export class Passport {
  @Field(() => ID, { nullable: false })
  userId!: string;

  @Field(() => String, { nullable: false })
  placeId!: string;

  @Field(() => Float, { nullable: false })
  lat!: number;

  @Field(() => Float, { nullable: false })
  lng!: number;

  @Field(() => Date, { nullable: false })
  setAt!: Date;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;
}
