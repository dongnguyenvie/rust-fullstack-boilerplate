import { Field, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class AdminEnableAccountInput {
  @Field()
  @IsUUID()
  adminId: string;
}
