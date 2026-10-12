import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsIn, IsInt, IsUUID, Max, Min } from 'class-validator';
import { VERIFICATION_RULES } from '../verification.constants';

@InputType()
export class CreateVerificationUploadInput {
  @Field(() => ID) @IsUUID() requestId: string;
  @Field() @IsIn([...VERIFICATION_RULES.contentTypes]) contentType: string;
  @Field(() => Int) @IsInt() @Min(1) @Max(VERIFICATION_RULES.maxBytes) sizeBytes: number;
}
