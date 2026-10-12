import { Field, InputType } from '@nestjs/graphql';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { Locale } from '@repo/core';

@InputType()
export class RequestEmailChangeInput {
  @Field() @IsString() @MaxLength(320) newEmail: string;
  /** Language of the OTP email; defaults to the member's locale. */
  @Field(() => Locale, { nullable: true }) @IsOptional() @IsIn(Object.values(Locale)) locale?: Locale;
}
