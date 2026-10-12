import { Field, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class UnlinkIdentityInput {
  @Field() @IsUUID() id: string;
}
