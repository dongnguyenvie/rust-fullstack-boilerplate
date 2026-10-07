import { Field, InputType } from '@nestjs/graphql';
import { IsString, IsUUID } from 'class-validator';

@InputType()
export class RefreshSessionInput {
  @Field() @IsString() refreshToken: string;
  @Field() @IsUUID() deviceId: string;
}
