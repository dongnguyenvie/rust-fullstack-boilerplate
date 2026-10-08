import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { DataExportStatus } from '@modules/users/users.constants';
import { Int } from '@nestjs/graphql';

@ObjectType()
export class DataExport {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  userId!: string;

  @Field(() => DataExportStatus, { defaultValue: 'PENDING', nullable: false })
  status!: string;

  @Field(() => Date, { nullable: false })
  requestedAt!: Date;

  @Field(() => Date, { nullable: true })
  readyAt!: Date | null;

  @Field(() => Date, { nullable: true })
  expiresAt!: Date | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  /**
   * Logical object key (no S3_KEY_PREFIX; S3Service adds it). Set with `bucket` once READY.
   */
  @Field(() => String, {
    description: 'Logical object key (no S3_KEY_PREFIX; S3Service adds it). Set with `bucket` once READY.',
    nullable: true,
  })
  storageKey!: string | null;

  @Field(() => String, { nullable: true })
  bucket!: string | null;

  @Field(() => Int, { nullable: true })
  sizeBytes!: number | null;
}
