import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class AdminSignOutOutput {
  @Field()
  ok: boolean;
}
