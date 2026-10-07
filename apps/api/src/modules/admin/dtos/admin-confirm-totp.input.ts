import { Field, InputType } from '@nestjs/graphql';
import { IsString, MaxLength } from 'class-validator';

@InputType()
export class AdminConfirmTotpInput {
  @Field()
  @IsString()
  challengeId: string;

  /** A 6-digit authenticator code, or a recovery code. */
  @Field()
  @IsString()
  @MaxLength(32)
  code: string;
}
