import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';

@ObjectType()
export class ProfileVideo {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => String, { nullable: false })
  fileId!: string;

  @Field(() => String, { nullable: false })
  storageKey!: string;

  @Field(() => String, { nullable: false })
  bucket!: string;

  @Field(() => String, { nullable: false })
  contentType!: string;

  @Field(() => Int, { nullable: false })
  sizeBytes!: number;

  /**
   * Client-measured (PRO-151), ≤ 15 000.
   */
  @Field(() => Int, { description: 'Client-measured (PRO-151), ≤ 15 000.', nullable: false })
  durationMs!: number;

  @Field(() => Int, { nullable: false })
  width!: number;

  @Field(() => Int, { nullable: false })
  height!: number;

  /**
   * PENDING | APPROVED | REJECTED
   */
  @Field(() => String, {
    defaultValue: 'PENDING',
    description: 'PENDING | APPROVED | REJECTED',
    nullable: false,
  })
  moderationStatus!: string;

  @Field(() => String, { nullable: true })
  rejectionReason!: string | null;

  @Field(() => Date, { nullable: true })
  moderatedAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Date, { nullable: false })
  updatedAt!: Date;

  @Field(() => Date, { nullable: true })
  deletedAt!: Date | null;
}
