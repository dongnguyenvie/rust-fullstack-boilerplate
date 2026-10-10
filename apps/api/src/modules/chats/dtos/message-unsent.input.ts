import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

@InputType()
export class MessageUnsentInput {
  /** Omit for all my conversations. */
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() conversationId?: string | null;
}
