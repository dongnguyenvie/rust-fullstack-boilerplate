import { Field, InputType } from '@nestjs/graphql';
import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';

@InputType()
export class RequestPhoneOtpInput {
  /** International (`+84 912 345 678`) or national digits together with `country`. */
  @Field() @IsString() @MaxLength(32) phone: string;
  /** ISO 3166-1 alpha-2 of the picked country; used when `phone` has no `+`. */
  @Field({ nullable: true }) @IsOptional() @IsString() @Length(2, 2) country?: string;
  @Field({ defaultValue: 'en' }) @IsIn(['en', 'vi']) locale: 'en' | 'vi';
}
