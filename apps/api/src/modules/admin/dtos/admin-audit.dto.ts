import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsDate, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import GraphQLJSON from 'graphql-type-json';
import { PageInfo } from '@modules/@shared/dtos/cursor-output.factory';
import { ADMIN_MAX_PAGE_SIZE } from '../admin.constants';
import { Type } from 'class-transformer';

@InputType()
export class AuditLogFilterInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  actorId?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsUUID()
  targetUserId?: string;

  /** An action value such as `user.ban` or `permission_denied`. */
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  action?: string;

  @Field({ nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @Field({ nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;

  @Field(() => Int, { defaultValue: 50 })
  @IsInt()
  @Min(1)
  @Max(ADMIN_MAX_PAGE_SIZE)
  first: number = 50;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  after?: string;
}

@ObjectType()
export class AuditLogEntry {
  @Field()
  id: string;

  @Field(() => String, { nullable: true })
  actorId: string | null;

  @Field(() => String, { nullable: true })
  actorEmail: string | null;

  @Field()
  action: string;

  @Field()
  entityType: string;

  @Field(() => String, { nullable: true })
  entityId: string | null;

  @Field(() => String, { nullable: true })
  targetUserId: string | null;

  @Field(() => GraphQLJSON, { nullable: true })
  before: unknown;

  @Field(() => GraphQLJSON, { nullable: true })
  after: unknown;

  @Field(() => String, { nullable: true })
  requestId: string | null;

  @Field()
  createdAt: Date;
}

@ObjectType()
export class AuditLogPage {
  @Field(() => [AuditLogEntry])
  data: AuditLogEntry[];

  @Field(() => PageInfo)
  pageInfo: PageInfo;
}
