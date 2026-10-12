import { Field, InputType } from '@nestjs/graphql';
import { IsOptional, IsString, MaxLength } from 'class-validator';

@InputType()
export class LinkAppleIdentityInput {
  @Field() @IsString() identityToken: string;
  @Field() @IsString() rawNonce: string;
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(512) authorizationCode?: string;
}
