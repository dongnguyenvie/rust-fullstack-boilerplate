import { Field, InputType } from '@nestjs/graphql';
import { IsIn } from 'class-validator';
import { Locale } from '@repo/core';

@InputType()
export class UpdateLocaleInput {
  @Field(() => Locale) @IsIn(Object.values(Locale)) locale: Locale;
}
