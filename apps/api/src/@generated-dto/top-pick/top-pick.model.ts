import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';
import { Float } from '@nestjs/graphql';

@ObjectType()
export class TopPick {
  @Field(() => String, { nullable: false })
  viewerId!: string;

  @Field(() => String, { nullable: false })
  candidateId!: string;

  /**
   * 1 = best (DIS-122).
   */
  @Field(() => Int, { description: '1 = best (DIS-122).', nullable: false })
  rank!: number;

  @Field(() => Float, { nullable: false })
  score!: number;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  expiresAt!: Date;
}
