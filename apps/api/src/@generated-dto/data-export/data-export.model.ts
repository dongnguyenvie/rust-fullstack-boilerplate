import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { Int } from '@nestjs/graphql';

@ObjectType()
export class DataExport {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  /**
   * PENDING | READY | FAILED | EXPIRED
   */
  @Field(() => String, {
    defaultValue: 'PENDING',
    description: 'PENDING | READY | FAILED | EXPIRED',
    nullable: false,
  })
  status!: string;

  @Field(() => Date, { nullable: false })
  requestedAt!: Date;

  @Field(() => Date, { nullable: true })
  readyAt!: Date | null;

  @Field(() => Date, { nullable: true })
  expiresAt!: Date | null;

  @Field(() => String, { nullable: true })
  fileKey!: string | null;

  @Field(() => String, { nullable: true })
  bucket!: string | null;

  @Field(() => Int, { nullable: true })
  sizeBytes!: number | null;
}
