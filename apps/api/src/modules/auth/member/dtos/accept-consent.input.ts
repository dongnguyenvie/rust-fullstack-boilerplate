import { Field, InputType } from '@nestjs/graphql';
import { IsString, MaxLength } from 'class-validator';

@InputType()
export class AcceptConsentInput {
  @Field() @IsString() @MaxLength(32) termsVersion: string;
  @Field() @IsString() @MaxLength(32) privacyVersion: string;
}
