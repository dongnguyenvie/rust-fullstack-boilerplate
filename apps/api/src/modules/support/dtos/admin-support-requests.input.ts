import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsOptional } from 'class-validator';
import { SupportCategory, SupportRequestStatus } from '@repo/core';
import { CursorPaginationInput } from '@shared/dtos/cursor-pagination.input';

@InputType()
export class AdminSupportRequestsInput extends CursorPaginationInput {
  @Field(() => SupportRequestStatus, { nullable: true })
  @IsOptional()
  @IsEnum(SupportRequestStatus)
  status?: SupportRequestStatus;
  @Field(() => SupportCategory, { nullable: true })
  @IsOptional()
  @IsEnum(SupportCategory)
  category?: SupportCategory;
}
