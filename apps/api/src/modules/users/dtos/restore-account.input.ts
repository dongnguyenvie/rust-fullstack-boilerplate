import { Field, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsString, MaxLength, ValidateNested } from 'class-validator';
import { DeviceInput } from '@modules/auth/member/member-auth.dto';

@InputType()
export class RestoreAccountInput {
  /** From `extensions.originalError.restoreToken` of the `ACCOUNT_PENDING_DELETION` sign-in error. */
  @Field() @IsString() @MaxLength(128) restoreToken: string;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}
