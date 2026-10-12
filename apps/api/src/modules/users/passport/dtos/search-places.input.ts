import { Field, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsString } from 'class-validator';
import { PLACE_SEARCH_DEFAULT } from './passport.dto';

@InputType()
export class SearchPlacesInput {
  @Field() @IsString() query: string;
  @Field(() => Int, { defaultValue: PLACE_SEARCH_DEFAULT }) @IsOptional() @IsInt() first: number;
}
