import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

@InputType()
export class IcebreakersInput {
  @Field(() => ID) @IsUUID() conversationId: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() locale?: string | null;
}
