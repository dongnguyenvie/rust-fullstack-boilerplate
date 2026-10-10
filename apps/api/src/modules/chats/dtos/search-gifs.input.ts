import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

@InputType()
export class SearchGifsInput {
  @Field() @IsString() query: string;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() @Min(1) @Max(100) first?: number | null;
  /** Opaque `pageInfo.endCursor` of the previous page. */
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() after?: string | null;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() locale?: string | null;
}
