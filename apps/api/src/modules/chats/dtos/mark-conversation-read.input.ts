import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

@InputType()
export class MarkConversationReadInput {
  @Field(() => ID) @IsUUID() conversationId: string;
  @Field(() => ID) @IsUUID() messageId: string;
}
