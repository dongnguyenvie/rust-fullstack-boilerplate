import { Field, Float, ID, InputType, ObjectType } from '@nestjs/graphql';
import { IsLatitude, IsLongitude, IsOptional, IsString, MaxLength } from 'class-validator';

/** DIS-110: a catalog city. `countryName` is in the member's locale. */
@ObjectType()
export class Place {
  @Field(() => ID) id: string;
  @Field() name: string;
  @Field() countryCode: string;
  @Field() countryName: string;
}

/** DIS-112: the member's passport, recents and whether they may use it now. */
@ObjectType()
export class PassportStatus {
  /** The city in use, or null at the real location. */
  @Field(() => Place, { nullable: true }) active: Place | null;
  @Field(() => Date, { nullable: true }) setAt: Date | null;
  /** Last distinct places set, newest first. */
  @Field(() => [Place]) recent: Place[];
  @Field() canUsePassport: boolean;
}

/** DIS-111: a catalog id, or a point that snaps to the nearest city within 100 km. */
@InputType()
export class SetPassportLocationInput {
  @Field(() => ID, { nullable: true }) @IsOptional() @IsString() @MaxLength(64) placeId?: string;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsLatitude() lat?: number;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsLongitude() lng?: number;
}

/** DIS-110: `searchPlaces(first)` default and cap. */
export const PLACE_SEARCH_DEFAULT = 10;
export const PLACE_SEARCH_MAX = 20;
