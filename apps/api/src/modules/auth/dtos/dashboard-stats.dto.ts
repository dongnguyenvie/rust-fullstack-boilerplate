import { Field, Int, ObjectType } from '@nestjs/graphql';
import { createDataOutput } from '@modules/@shared/dtos/data-output.factory';

@ObjectType()
export class GetDashboardStatsOutput {
  @Field(() => Int) totalUsers: number;
  @Field(() => Int) activeUsers: number;
  @Field(() => Int) totalRoles: number;
}

export const Admin_GetDashboardStatsDataOutput = createDataOutput(
  GetDashboardStatsOutput,
  'Admin_GetDashboardStatsDataOutput',
);
export type Admin_GetDashboardStatsDataOutput = InstanceType<typeof Admin_GetDashboardStatsDataOutput>;
