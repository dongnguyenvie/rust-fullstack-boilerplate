import { Field, ID, InputType } from '@nestjs/graphql';
import { IsEnum, IsUUID } from 'class-validator';
import { Locale } from '@repo/core';

@InputType()
export class AdminCampaignPreviewInput {
  @Field(() => ID) @IsUUID() id: string;
  @Field(() => Locale) @IsEnum(Locale) locale: Locale;
}
