import { Field, InputType } from '@nestjs/graphql';
import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { Locale } from '@repo/core';

@InputType()
export class RequestPhoneChangeInput {
  @Field() @IsString() @MaxLength(32) newPhone: string;
  /** ISO code of the picked country; used when `newPhone` has no `+`. */
  @Field({ nullable: true }) @IsOptional() @IsString() @Length(2, 2) country?: string;
  @Field(() => Locale, { nullable: true }) @IsOptional() @IsIn(Object.values(Locale)) locale?: Locale;
}
