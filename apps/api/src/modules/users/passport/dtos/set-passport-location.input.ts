import { Field, Float, ID, InputType } from '@nestjs/graphql';
import { IsLatitude, IsLongitude, IsOptional, IsString, MaxLength } from 'class-validator';

/** DIS-111: a catalog id, or a point that snaps to the nearest city within 100 km. */
@InputType()
export class SetPassportLocationInput {
  @Field(() => ID, { nullable: true }) @IsOptional() @IsString() @MaxLength(64) placeId?: string;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsLatitude() lat?: number;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsLongitude() lng?: number;
}
