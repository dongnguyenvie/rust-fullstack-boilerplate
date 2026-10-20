import { Field, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';
import { ConsentInput, DeviceInput } from '../../dtos/member-auth.dto';

@InputType()
export class VerifyEmailOtpInput {
  @Field() @IsUUID() challengeId: string;
  @Field() @IsString() @MaxLength(16) code: string;
  /** Required when the code creates a new account (ACC-25). */
  @Field(() => ConsentInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => ConsentInput)
  consent?: ConsentInput;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}
