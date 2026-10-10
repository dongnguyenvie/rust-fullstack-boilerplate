import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

@InputType()
export class MessagesInput {
  @Field(() => ID) @IsUUID() conversationId: string;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() @Min(1) @Max(100) first?: number | null;
  /** Message id: the page of messages older than it. */
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() before?: string | null;
  /** Message id: the page of messages newer than it (reconnect catch-up). */
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() after?: string | null;
}
