import { Field, InputType } from '@nestjs/graphql';
import { IsString, MaxLength } from 'class-validator';

/** SUB-32: the code as typed; the service normalises it. */
@InputType()
export class ApplyInviteCodeInput {
  @Field() @IsString() @MaxLength(64) code: string;
}
