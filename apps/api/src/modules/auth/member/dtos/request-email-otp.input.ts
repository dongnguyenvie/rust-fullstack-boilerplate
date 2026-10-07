import { Field, InputType } from '@nestjs/graphql';
import { IsIn, IsString, MaxLength } from 'class-validator';

@InputType()
export class RequestEmailOtpInput {
  @Field() @IsString() @MaxLength(320) email: string;
  @Field({ defaultValue: 'en' }) @IsIn(['en', 'vi']) locale: 'en' | 'vi';
}
