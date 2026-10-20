import { Field, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { AppleFullNameInput, ConsentInput, DeviceInput } from '../../dtos/member-auth.dto';

@InputType()
export class SignInWithAppleInput {
  @Field() @IsString() identityToken: string;
  /** The un-hashed nonce; the identity token carries its SHA-256. */
  @Field() @IsString() rawNonce: string;
  /** Apple sends the name on the first sign-in only. */
  @Field(() => AppleFullNameInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => AppleFullNameInput)
  fullName?: AppleFullNameInput;
  /** Exchanged for a refresh token so the grant can be revoked on deletion (ACC-17). */
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(512) authorizationCode?: string;
  @Field(() => ConsentInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => ConsentInput)
  consent?: ConsentInput;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}
