import { Field, ObjectType } from '@nestjs/graphql';
import { createDataOutput } from '@modules/@shared/dtos/data-output.factory';
import { PermissionKey, RoleName } from '@repo/core';

/** The authenticated user's role names and flattened `resource:verb` permissions. */
@ObjectType()
export class MyAccessOutput {
  @Field(() => [RoleName]) roles: RoleName[];
  @Field(() => [PermissionKey]) permissions: PermissionKey[];
}

export const MyAccessDataOutput = createDataOutput(MyAccessOutput, 'MyAccessDataOutput');
export type MyAccessDataOutput = InstanceType<typeof MyAccessDataOutput>;
