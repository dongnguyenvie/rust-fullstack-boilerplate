import { Field, InputType } from '@nestjs/graphql';
import { IsBoolean, IsString } from 'class-validator';

@InputType()
export class AdminSetPromoCodeActiveInput {
  @Field() @IsString() id: string;
  @Field() @IsBoolean() active: boolean;
}
