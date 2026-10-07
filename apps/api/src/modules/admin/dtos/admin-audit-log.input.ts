import { Field, InputType, Int } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsDate, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { ADMIN_MAX_PAGE_SIZE } from '../admin.constants';

@InputType()
export class AdminAuditLogInput {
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
