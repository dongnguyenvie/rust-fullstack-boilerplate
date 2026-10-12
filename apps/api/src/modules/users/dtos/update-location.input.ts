import { Field, Float, InputType } from '@nestjs/graphql';
import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

@InputType()
export class UpdateLocationInput {
  @Field(() => Float) @IsNumber() lat: number;
  @Field(() => Float) @IsNumber() lng: number;
  /** IANA zone of the device (PRO-12). */
  @Field({ nullable: true }) @IsOptional() @IsString() @MaxLength(64) timeZone?: string;
}
