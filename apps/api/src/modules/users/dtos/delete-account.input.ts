import { Field, InputType } from '@nestjs/graphql';
import { IsOptional, IsString, MaxLength } from 'class-validator';

@InputType()
export class DeleteAccountInput {
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(500) reason?: string;
}
