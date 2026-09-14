import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsArray, IsString } from 'class-validator';
import { User } from '@generated-dto/user/user.model';
import { createDataOutput } from '@modules/@shared/dtos/data-output.factory';

@InputType()
export class Admin_UpdateUserPrivilegesInput {
  @Field()
  @IsString()
  userId: string;

  @Field(() => [Int])
  @IsArray()
  privileges: number[];
}

export const Admin_UpdateUserPrivilegesDataOutput = createDataOutput(User, 'Admin_UpdateUserPrivilegesDataOutput');
export type Admin_UpdateUserPrivilegesDataOutput = InstanceType<typeof Admin_UpdateUserPrivilegesDataOutput>;
