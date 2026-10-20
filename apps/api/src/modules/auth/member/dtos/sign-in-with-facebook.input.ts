import { Field, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsEnum, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { FacebookTokenKind } from '@repo/core';
import { ConsentInput, DeviceInput } from '../../dtos/member-auth.dto';

@InputType()
export class SignInWithFacebookInput {
  /** Graph access token (Android, web) or the Limited Login OIDC token (iOS). */
  @Field() @IsString() @MaxLength(4096) token: string;
  @Field(() => FacebookTokenKind) @IsEnum(FacebookTokenKind) kind: FacebookTokenKind;
  /** Limited Login only: the raw nonce the client passed to the login call. */
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(128) nonce?: string;
  @Field(() => ConsentInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => ConsentInput)
  consent?: ConsentInput;
  @Field(() => DeviceInput) @ValidateNested() @Type(() => DeviceInput) device: DeviceInput;
}
