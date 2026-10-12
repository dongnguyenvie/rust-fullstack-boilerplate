import { Field, InputType } from '@nestjs/graphql';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { FacebookTokenKind } from '@repo/core';

@InputType()
export class LinkFacebookIdentityInput {
  @Field() @IsString() @MaxLength(4096) token: string;
  @Field(() => FacebookTokenKind) @IsEnum(FacebookTokenKind) kind: FacebookTokenKind;
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(128) nonce?: string;
}
