import { Field, InputType } from '@nestjs/graphql';
import { IsUUID } from 'class-validator';

@InputType()
export class AdminResetTotpInput {
  @Field()
  @IsUUID()
  adminId: string;
}
