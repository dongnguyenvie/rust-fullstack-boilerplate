import { Field, InputType } from '@nestjs/graphql';
import { IsString } from 'class-validator';

@InputType()
export class AdminRefreshInput {
  @Field()
  @IsString()
  refreshToken: string;
}
