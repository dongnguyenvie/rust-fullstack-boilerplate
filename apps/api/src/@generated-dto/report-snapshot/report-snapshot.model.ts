import { Field } from '@nestjs/graphql';
import { ObjectType } from '@nestjs/graphql';
import { ID } from '@nestjs/graphql';
import { GraphQLJSON } from 'graphql-type-json';
import { Report } from '../report/report.model';

@ObjectType()
export class ReportSnapshot {
  @Field(() => ID, { nullable: false })
  id!: string;

  @Field(() => String, { nullable: false })
  reportId!: string;

  /**
   * { firstName, bio, jobTitle, company, school, photos: [{ photoId, key, bucket, copied }] }
   */
  @Field(() => GraphQLJSON, {
    description: '{ firstName, bio, jobTitle, company, school, photos: [{ photoId, key, bucket, copied }] }',
    nullable: true,
  })
  profileSnapshot!: any | null;

  /**
   * { conversationId, purged, messages: [{ id, senderId, kind, text, createdAt, photo: { key, bucket, copied } | null }] }
   */
  @Field(() => GraphQLJSON, {
    description:
      '{ conversationId, purged, messages: [{ id, senderId, kind, text, createdAt, photo: { key, bucket, copied } | null }] }',
    nullable: true,
  })
  chatSnapshot!: any | null;

  @Field(() => Date, { nullable: false })
  createdAt!: Date;

  @Field(() => Report, { nullable: false })
  report?: Report;
}
