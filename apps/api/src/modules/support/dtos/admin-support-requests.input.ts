import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsOptional } from 'class-validator';
import { CursorPaginationInput } from '@modules/@shared/dtos/cursor-pagination.input';
import { SupportCategory, SupportRequestStatus } from '../support.constants';

@InputType()
export class AdminSupportRequestsInput extends CursorPaginationInput {
  @Field(() => SupportRequestStatus, { nullable: true }) @IsOptional() @IsEnum(SupportRequestStatus) status?: SupportRequestStatus;
  @Field(() => SupportCategory, { nullable: true }) @IsOptional() @IsEnum(SupportCategory) category?: SupportCategory;
}
