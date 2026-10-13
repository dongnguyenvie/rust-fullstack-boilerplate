import { Field, InputType } from '@nestjs/graphql';
import { DELETE_ACCOUNT_REASON_MAX } from '@repo/core';
import { IsOptional, IsString, MaxLength } from 'class-validator';

@InputType()
export class DeleteAccountInput {
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(DELETE_ACCOUNT_REASON_MAX) reason?: string;
}
